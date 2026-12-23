BEGIN;

DO $$
DECLARE
    customer_id uuid := gen_random_uuid();
    quotation_id uuid := gen_random_uuid();
    first_item_id uuid := gen_random_uuid();
BEGIN
    -- Required application tables
    IF to_regclass('public."Customers"') IS NULL
       OR to_regclass('public."Quotations"') IS NULL
       OR to_regclass('public."QuotationItems"') IS NULL
       OR to_regclass('public."CompanySettings"') IS NULL
    THEN
        RAISE EXCEPTION 'Application tables are missing';
    END IF;

    RAISE NOTICE 'PASS: application tables exist';

    -- Required Identity tables
    IF to_regclass('public."AspNetUsers"') IS NULL
       OR to_regclass('public."AspNetRoles"') IS NULL
       OR to_regclass('public."AspNetUserRoles"') IS NULL
       OR to_regclass('public."AspNetUserClaims"') IS NULL
       OR to_regclass('public."AspNetUserLogins"') IS NULL
       OR to_regclass('public."AspNetUserTokens"') IS NULL
       OR to_regclass('public."AspNetRoleClaims"') IS NULL
    THEN
        RAISE EXCEPTION 'Identity tables are missing';
    END IF;

    RAISE NOTICE 'PASS: Identity tables exist';

    -- Migration history
    IF NOT EXISTS (
        SELECT 1
        FROM "__EFMigrationsHistory"
        WHERE "MigrationId" LIKE '%InitialBackendSchema'
    ) THEN
        RAISE EXCEPTION 'InitialBackendSchema migration is missing';
    END IF;

    RAISE NOTICE 'PASS: migration recorded';

    -- Identity email uniqueness
    IF NOT EXISTS (
        SELECT 1
        FROM pg_indexes
        WHERE schemaname = 'public'
          AND tablename = 'AspNetUsers'
          AND indexname = 'EmailIndex'
          AND indexdef ILIKE '%UNIQUE%'
    ) THEN
        RAISE EXCEPTION 'Unique normalized email index is missing';
    END IF;

    RAISE NOTICE 'PASS: normalized email unique index';

    -- Insert valid temporary customer
    INSERT INTO "Customers" (
        "Id",
        "Name",
        "CompanyName",
        "Email",
        "Phone",
        "CreatedAt",
        "IsArchived"
    ) VALUES (
        customer_id,
        'Schema Test Customer',
        'Schema Test Company',
        'schema-test@example.invalid',
        '0000000000',
        now(),
        false
    );

    -- Insert valid temporary quotation
    INSERT INTO "Quotations" (
        "Id",
        "CustomerId",
        "Reference",
        "Status",
        "CreatedAt",
        "Version"
    ) VALUES (
        quotation_id,
        customer_id,
        'BF-' || replace(quotation_id::text, '-', ''),
        'Draft',
        now(),
        gen_random_uuid()
    );

    RAISE NOTICE 'PASS: valid customer and quotation inserts';

    -- Reject invalid quotation status
    BEGIN
        INSERT INTO "Quotations" (
            "Id",
            "CustomerId",
            "Reference",
            "Status",
            "CreatedAt",
            "Version"
        ) VALUES (
            gen_random_uuid(),
            customer_id,
            'INVALID-STATUS',
            'Unknown',
            now(),
            gen_random_uuid()
        );

        RAISE EXCEPTION 'Invalid quotation status was accepted';
    EXCEPTION
        WHEN check_violation THEN
            RAISE NOTICE 'PASS: invalid status rejected';
    END;

    -- Reject zero quantity
    BEGIN
        INSERT INTO "QuotationItems" (
            "Id",
            "QuotationId",
            "Description",
            "Quantity",
            "UnitPrice",
            "Position"
        ) VALUES (
            gen_random_uuid(),
            quotation_id,
            'Invalid quantity',
            0,
            10.00,
            0
        );

        RAISE EXCEPTION 'Zero quantity was accepted';
    EXCEPTION
        WHEN check_violation THEN
            RAISE NOTICE 'PASS: zero quantity rejected';
    END;

    -- Reject negative unit price
    BEGIN
        INSERT INTO "QuotationItems" (
            "Id",
            "QuotationId",
            "Description",
            "Quantity",
            "UnitPrice",
            "Position"
        ) VALUES (
            gen_random_uuid(),
            quotation_id,
            'Invalid price',
            1.000,
            -1.00,
            0
        );

        RAISE EXCEPTION 'Negative unit price was accepted';
    EXCEPTION
        WHEN check_violation THEN
            RAISE NOTICE 'PASS: negative unit price rejected';
    END;

    -- Insert valid item
    INSERT INTO "QuotationItems" (
        "Id",
        "QuotationId",
        "Description",
        "Quantity",
        "UnitPrice",
        "Position"
    ) VALUES (
        first_item_id,
        quotation_id,
        'Valid test item',
        1.000,
        10.00,
        0
    );

    -- Reject duplicate position
    BEGIN
        INSERT INTO "QuotationItems" (
            "Id",
            "QuotationId",
            "Description",
            "Quantity",
            "UnitPrice",
            "Position"
        ) VALUES (
            gen_random_uuid(),
            quotation_id,
            'Duplicate position',
            1.000,
            20.00,
            0
        );

        RAISE EXCEPTION 'Duplicate item position was accepted';
    EXCEPTION
        WHEN unique_violation THEN
            RAISE NOTICE 'PASS: duplicate position rejected';
    END;

    -- Reject invalid company settings ID
    BEGIN
        INSERT INTO "CompanySettings" (
            "Id",
            "CompanyName",
            "ContactEmail"
        ) VALUES (
            2,
            'Invalid company',
            'invalid@example.com'
        );

        RAISE EXCEPTION 'Non-singleton settings ID was accepted';
    EXCEPTION
        WHEN check_violation THEN
            RAISE NOTICE 'PASS: singleton settings constraint';
    END;

    -- Reject quotation without customer
    BEGIN
        INSERT INTO "Quotations" (
            "Id",
            "CustomerId",
            "Reference",
            "Status",
            "CreatedAt",
            "Version"
        ) VALUES (
            gen_random_uuid(),
            gen_random_uuid(),
            'MISSING-CUSTOMER',
            'Draft',
            now(),
            gen_random_uuid()
        );

        RAISE EXCEPTION 'Invalid customer reference was accepted';
    EXCEPTION
        WHEN foreign_key_violation THEN
            RAISE NOTICE 'PASS: customer foreign key enforced';
    END;
END $$;

ROLLBACK;