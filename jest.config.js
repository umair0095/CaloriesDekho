/** Jest config for unit tests (GoalEtaService, etc.). Run: npm test */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  roots: ['<rootDir>/services', '<rootDir>/features', '<rootDir>/utils'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: 'tsconfig.json' }],
  },
  collectCoverageFrom: ['services/**/*.ts', 'utils/**/*.ts', '!services/__tests__/**', '!utils/__tests__/**'],
  coverageDirectory: 'coverage',
  verbose: true,
};
