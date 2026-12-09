import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createMockQuotationService } from '../src/features/quotations/mock-quotation-service.ts';
import { quotationSeed } from '../src/features/quotations/quotation-seed.ts';
import { createMockCustomerService } from '../src/features/customers/mock-customer-service.ts';
import { customerSeed } from '../src/features/customers/customer-seed.ts';

const admin = {
  id: 'admin',
  name: 'Admin',
  email: 'admin@example.com',
  admin: true,
  active: true,
};

const sales = {
  ...admin,
  id: 'sales',
  admin: false,
};

const active = customerSeed.find((c) => !c.isArchived);

const archived = customerSeed.find((c) => c.isArchived);

const missingId = '00000000-0000-4000-8000-999999999999';

const item = {
  description: 'Consulting',
  quantity: 2,
  unitPrice: 125,
};

const input = {
  customerId: active.id,
  items: [item],
};

function setup(seed = quotationSeed) {
  const customers = createMockCustomerService();

  const service = createMockQuotationService(customers, seed);

  return { customers, service };
}

// QS-01 — Seed Integrity & Default List

test('seed retains 36 records, stable references, customer relationships and the empty draft', async () => {
  const { service } = setup();

  const result = await service.getQuotations(sales);

  assert.equal(result.totalCount, 36);
  assert.equal(result.items.length, 20);
  assert.equal(result.totalPages, 2);

  assert.equal(result.items[0].reference, 'QUO-2026-0036');

  assert.equal(new Set(quotationSeed.map((q) => q.id)).size, 36);

  assert.equal(new Set(quotationSeed.map((q) => q.reference)).size, 36);

  assert.ok(quotationSeed.every((q) => customerSeed.some((c) => c.id === q.customerId)));

  assert.equal(quotationSeed.filter((q) => q.status === 'Draft' && !q.items.length).length, 1);

  const q = await service.getQuotationById(admin, quotationSeed[0].id);

  assert.equal(
    q.totalAmount,
    q.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0),
  );
});

// QS-02 — Search, Filtering & Pagination

test('reference search, customer and status filters combine before pagination', async () => {
  const { service } = setup();

  const expected = quotationSeed.filter(
    (q) => q.customerId === active.id && q.status === 'Accepted',
  );

  const result = await service.getQuotations(admin, {
    search: ' quo-2026- ',
    customerId: active.id.toUpperCase(),
    status: 'Accepted',
    pageSize: 1,
  });

  assert.equal(result.totalCount, expected.length);

  assert.deepEqual(
    result.items.map((q) => q.id),
    expected.slice(0, 1).map((q) => q.id),
  );

  const p1 = await service.getQuotations(sales, {
    pageSize: 6,
  });

  const p2 = await service.getQuotations(sales, {
    page: 2,
    pageSize: 6,
  });

  assert.equal(p1.items.length, 6);
  assert.equal(p2.items.length, 6);

  assert.ok(p2.items.every((q) => !p1.items.some((p) => p.id === q.id)));
});

// QS-03 — Empty Results

test('empty filters and pages beyond the final page are successful', async () => {
  const { service } = setup();

  assert.deepEqual(
    await service.getQuotations(admin, {
      customerId: missingId,
    }),
    {
      items: [],
      page: 1,
      pageSize: 20,
      totalCount: 0,
      totalPages: 0,
    },
  );

  const result = await service.getQuotations(admin, {
    page: 99,
  });

  assert.equal(result.totalCount, 36);
  assert.deepEqual(result.items, []);
});

// QS-04 — Invalid Queries & Identifiers

test('invalid list queries and record identifiers return 400 or 404', async () => {
  const { service } = setup();

  for (const query of [
    null,
    [],
    { search: 1 },
    { page: 0 },
    { page: 1.5 },
    { pageSize: 101 },
    { pageSize: 0 },
    { status: 'Unknown' },
    { customerId: 'bad' },
  ]) {
    await assert.rejects(service.getQuotations(admin, query), { status: 400 });
  }

  await assert.rejects(service.getQuotationById(admin, 'bad'), { status: 400 });

  await assert.rejects(service.getQuotationById(admin, missingId), { status: 404 });
});

// QS-05 — Draft Creation & Unique References

test('both active roles create drafts, with generated identifiers and unique references', async () => {
  const { service } = setup();

  const created = await Promise.all(
    [admin, sales].map((actor) =>
      service.createQuotation(actor, {
        ...input,
        status: 'Accepted',
        id: missingId,
        reference: 'forged',
        totalAmount: 1,
      }),
    ),
  );

  for (const q of created) {
    assert.equal(q.status, 'Draft');

    assert.notEqual(q.id, missingId);

    assert.match(q.reference, /^QUO-\d{4}-\d{4,}$/);

    assert.equal(q.totalAmount, 250);

    assert.ok(Number.isFinite(Date.parse(q.createdAt)));
  }

  assert.notEqual(created[0].id, created[1].id);

  assert.notEqual(created[0].reference, created[1].reference);

  assert.ok(created.every((q) => !quotationSeed.some((s) => s.reference === q.reference)));

  assert.equal((await service.getQuotations(admin)).totalCount, 38);
});

// QS-06 — Live Customer Service Integration

test('creation uses the injected live customer service rather than static customer data', async () => {
  const { customers, service } = setup([]);

  const customer = await customers.createCustomer(sales, {
    name: 'New Contact',
    companyName: 'New Company',
    email: 'new@example.com',
    phone: '5551234567',
  });

  const quote = await service.createQuotation(sales, {
    customerId: customer.id,
    items: [],
  });

  assert.equal(quote.customerId, customer.id);

  assert.equal(quote.totalAmount, 0);

  await customers.archiveCustomer(admin, customer.id);

  await assert.rejects(
    service.createQuotation(sales, {
      customerId: customer.id,
      items: [],
    }),
    { status: 409 },
  );

  assert.equal((await service.getQuotations(admin)).totalCount, 1);

  assert.deepEqual(await service.getQuotationById(sales, quote.id), quote);
});

// QS-07 — Customer Eligibility Validation

test('missing, archived and malformed customers are rejected without writes', async () => {
  const { service } = setup([]);

  for (const [customerId, status] of [
    [missingId, 404],
    [archived.id, 409],
    ['bad', 400],
  ]) {
    await assert.rejects(
      service.createQuotation(admin, {
        ...input,
        customerId,
      }),
      { status },
    );
  }

  assert.equal((await service.getQuotations(admin)).totalCount, 0);
});

// QS-08 — Item Validation & Numeric Overflow

test('invalid item values and overflow are rejected atomically', async () => {
  const { service } = setup([]);

  const invalid = [
    null,
    [],
    { ...item, description: '  ' },
    { ...item, quantity: 0 },
    { ...item, quantity: -1 },
    { ...item, quantity: NaN },
    { ...item, quantity: '2' },
    { ...item, unitPrice: -1 },
    { ...item, unitPrice: Infinity },
    {
      ...item,
      quantity: Number.MAX_VALUE,
    },
    {
      ...item,
      quantity: 1,
      unitPrice: Number.MAX_VALUE,
    },
  ];

  for (const value of invalid.slice(0, -1)) {
    await assert.rejects(
      service.createQuotation(admin, {
        ...input,
        items: [item, value],
      }),
      { status: 400 },
    );
  }

  await assert.rejects(
    service.createQuotation(admin, {
      ...input,
      items: [invalid.at(-1), invalid.at(-1)],
    }),
    { status: 400 },
  );

  await assert.rejects(
    service.createQuotation(admin, {
      ...input,
      items: null,
    }),
    { status: 400 },
  );

  await assert.rejects(
    service.createQuotation(admin, {
      ...input,
      items: new Array(1),
    }),
    { status: 400 },
  );

  assert.equal((await service.getQuotations(admin)).totalCount, 0);
});

// QS-09 — Draft Update & Total Recalculation

test('draft replacement normalizes item fields, recomputes totals and preserves metadata', async () => {
  const { service } = setup([]);

  const q = await service.createQuotation(admin, {
    ...input,
    items: [],
  });

  const updated = await service.updateQuotation(sales, q.id, {
    ...input,

    items: [
      {
        description: '  Support  ',
        quantity: 1.5,
        unitPrice: 100,
        total: 999,
      },
      {
        ...item,
        unitPrice: 0,
      },
    ],

    status: 'Sent',
    id: missingId,
    reference: 'forged',
    createdAt: 'fake',
    totalAmount: 999,
  });

  assert.deepEqual(updated, {
    ...q,

    items: [
      {
        description: 'Support',
        quantity: 1.5,
        unitPrice: 100,
      },
      {
        ...item,
        unitPrice: 0,
      },
    ],

    totalAmount: 150,
  });

  const cleared = await service.updateQuotation(admin, q.id, {
    ...input,
    items: [],
  });

  assert.deepEqual(cleared.items, []);
  assert.equal(cleared.totalAmount, 0);
});

// QS-10 — Atomic Invalid Update Rejection

test('invalid draft update does not partially replace existing data', async () => {
  const { service } = setup([]);

  const q = await service.createQuotation(sales, input);

  await assert.rejects(
    service.updateQuotation(admin, q.id, {
      ...input,
      items: [
        item,
        {
          ...item,
          quantity: 0,
        },
      ],
    }),
    { status: 400 },
  );

  await assert.rejects(
    service.updateQuotation(admin, q.id, {
      ...input,
      customerId: archived.id,
    }),
    { status: 409 },
  );

  assert.deepEqual(await service.getQuotationById(admin, q.id), q);
});

// QS-11 — Empty Draft & Invalid Transitions

test('empty draft cannot be sent and invalid or repeated transitions are rejected', async () => {
  const { service } = setup([]);

  const q = await service.createQuotation(admin, {
    ...input,
    items: [],
  });

  for (const status of ['Sent', 'Accepted', 'Rejected', 'Draft']) {
    await assert.rejects(service.changeQuotationStatus(sales, q.id, { status }), { status: 409 });
  }

  await assert.rejects(service.changeQuotationStatus(admin, q.id, { status: 'Unknown' }), {
    status: 400,
  });

  assert.deepEqual(await service.getQuotationById(admin, q.id), q);
});

// QS-12 — Valid Transitions & Locked Content

test('valid drafts become Sent, then Accepted or Rejected; content remains locked', async () => {
  const { service } = setup([]);

  for (const target of ['Accepted', 'Rejected']) {
    const q = await service.createQuotation(sales, input);

    const sent = await service.changeQuotationStatus(admin, q.id, {
      status: 'Sent',
      items: [],
    });

    assert.deepEqual(sent, {
      ...q,
      status: 'Sent',
    });

    await assert.rejects(
      service.updateQuotation(admin, q.id, {
        ...input,
        items: [],
      }),
      { status: 409 },
    );

    const final = await service.changeQuotationStatus(sales, q.id, {
      status: target,
    });

    assert.deepEqual(final, {
      ...q,
      status: target,
    });

    for (const status of ['Draft', 'Sent', 'Accepted', 'Rejected']) {
      await assert.rejects(service.changeQuotationStatus(admin, q.id, { status }), { status: 409 });
    }

    await assert.rejects(service.updateQuotation(admin, q.id, input), { status: 409 });
  }
});

// QS-13 — Archived Customer & Reassignment

test('archive policy blocks sending or editing for the archived customer but allows active reassignment and recording prior sent outcomes', async () => {
  const { service, customers } = setup([]);

  const draft = await service.createQuotation(admin, input);

  const sentDraft = await service.createQuotation(sales, input);

  await service.changeQuotationStatus(sales, sentDraft.id, { status: 'Sent' });

  await customers.archiveCustomer(admin, active.id);

  await assert.rejects(service.updateQuotation(admin, draft.id, input), { status: 409 });

  await assert.rejects(service.changeQuotationStatus(admin, draft.id, { status: 'Sent' }), {
    status: 409,
  });

  assert.equal(
    (
      await service.getQuotations(sales, {
        customerId: active.id,
      })
    ).totalCount,
    2,
  );

  assert.equal(
    (await service.changeQuotationStatus(sales, sentDraft.id, { status: 'Accepted' })).status,
    'Accepted',
  );

  const other = customerSeed.find((c) => !c.isArchived && c.id !== active.id);

  const moved = await service.updateQuotation(admin, draft.id, {
    ...input,
    customerId: other.id,
  });

  assert.equal(moved.customerId, other.id);

  assert.equal(
    (await service.changeQuotationStatus(admin, moved.id, { status: 'Sent' })).status,
    'Sent',
  );
});

// QS-14 — Authentication Checks

test('unauthenticated and disabled actors cannot read or mutate quotations', async () => {
  const { service } = setup();

  const id = quotationSeed[0].id;

  for (const actor of [
    null,
    {
      ...admin,
      active: false,
    },
  ]) {
    for (const operation of [
      () => service.getQuotations(actor),

      () => service.getQuotationById(actor, id),

      () => service.createQuotation(actor, input),

      () => service.updateQuotation(actor, id, input),

      () => service.changeQuotationStatus(actor, id, { status: 'Sent' }),
    ]) {
      await assert.rejects(operation(), { status: 401 });
    }
  }

  assert.equal((await service.getQuotations(admin)).totalCount, 36);
});

// QS-15 — Defensive Copies & Store Isolation

test('deep copies protect nested items, input and independent service instances', async () => {
  const { customers, service } = setup();

  const another = createMockQuotationService(customers);

  const id = quotationSeed[0].id;

  const first = await service.getQuotationById(admin, id);

  const original = structuredClone(first);

  first.items[0].description = 'changed';

  first.items.push(item);

  const list = await service.getQuotations(admin);

  list.items[0].items[0].quantity = 99;

  assert.deepEqual(await service.getQuotationById(admin, id), original);

  assert.deepEqual(await another.getQuotationById(admin, id), original);

  const request = structuredClone(input);

  const created = await service.createQuotation(admin, request);

  request.items[0].unitPrice = 0;

  assert.equal((await service.getQuotationById(admin, created.id)).totalAmount, 250);

  assert.equal((await another.getQuotations(admin)).totalCount, 36);
});

// QS-16 — Overlapping Update & Send Protection

test('overlapping draft update and send cannot overwrite a newer quotation snapshot', async () => {
  const { customers } = setup([]);

  let release;

  let pause = false;

  const reader = {
    async getCustomerById(actor, id) {
      if (pause) {
        await new Promise((resolve) => {
          release = resolve;
        });
      }

      return customers.getCustomerById(actor, id);
    },
  };

  const service = createMockQuotationService(reader, []);

  const q = await service.createQuotation(admin, input);

  pause = true;

  const updating = service.updateQuotation(admin, q.id, {
    ...input,
    items: [],
  });

  pause = false;

  const sent = await service.changeQuotationStatus(sales, q.id, { status: 'Sent' });

  release();

  await assert.rejects(updating, { status: 409 });

  assert.deepEqual(await service.getQuotationById(admin, q.id), sent);
});
