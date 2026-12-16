// Access code for the test site. Only a PBKDF2 hash is stored here, never the code.
// New code: `node scripts/make-access-code.mjs <code>` and paste the output below.
//
// NOTE: this is a threshold against casual visitors, not real security. The check runs
// in the browser, so someone who reads the code of the app can bypass it.
// Never put real customer data behind this.
export const ACCESS_CODE = {
  iterations: 300000,
  salt: 'c4ae471cd460c40ccfc55a9f7ba72e07',
  hash: 'cd99259b719c4389af6f521109418c4ae955d987480e42fdf53c33c169617b2e',
};
