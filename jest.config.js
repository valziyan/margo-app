// Screen tests: the whole app runs in memory against a stand-in for Firebase.
// The costing math is tested separately with vitest (npm run test:unit).
module.exports = {
  preset: 'jest-expo/android',
  roots: ['<rootDir>/tests/screens'],
  collectCoverageFrom: ['<rootDir>/src/**/*.{ts,tsx}'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
};
