type Mutation = 'login' | 'logout';

export function createAuthLifecycle() {
  let revision = 0;
  let mutation: Mutation | null = null;

  function invalidate(): void {
    revision += 1;
  }

  function beginRead(): number | null {
    if (mutation !== null) {
      return null;
    }

    return ++revision;
  }

  function beginMutation(kind: Mutation): number | null {
    if (mutation !== null) {
      return null;
    }

    mutation = kind;

    return ++revision;
  }

  function isCurrent(ticket: number): boolean {
    return ticket === revision;
  }

  function finishMutation(): void {
    mutation = null;
  }

  return {
    invalidate,
    beginRead,
    beginMutation,
    isCurrent,
    finishMutation,
  };
}
