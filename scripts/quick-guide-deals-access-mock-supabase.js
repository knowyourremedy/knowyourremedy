const listeners = [];

function sessionResult() {
  return { data: { session: window.__SESSION__ ?? null }, error: null };
}

function query() {
  const chain = {
    select() { return chain; },
    eq() { return chain; },
    order() { return chain; },
    async maybeSingle() {
      const plan = window.__PLAN__ ?? 'trial';
      const delay = window.__PLAN_DELAY_MS__ ?? 0;
      window.__PLAN_READS__ = window.__PLAN_READS__ || [];
      window.__PLAN_READS__.push(plan);
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
      return { data: { plan_status: plan }, error: null };
    },
    async single() {
      return chain.maybeSingle();
    },
    then(resolve, reject) {
      return Promise.resolve({ data: [], error: null }).then(resolve, reject);
    },
  };
  return chain;
}

export const supabase = {
  auth: {
    getSession: async () => sessionResult(),
    onAuthStateChange(callback) {
      listeners.push(callback);
      window.__AUTH_LISTENERS__ = listeners;
      return { data: { subscription: { unsubscribe() {} } } };
    },
  },
  from() {
    return query();
  },
};
