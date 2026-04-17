/** @type {import('jest').Config} */
module.exports = {
  moduleFileExtensions: ['ts', 'js', 'json'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@meetflow/shared-types$': '<rootDir>/../../../packages/shared-types/src/index.ts',
    '^@meetflow/shared-types/(.*)$': '<rootDir>/../../../packages/shared-types/src/$1',
    '^@meetflow/shared-utils$': '<rootDir>/../../../packages/shared-utils/src/index.ts',
    '^@meetflow/shared-utils/(.*)$': '<rootDir>/../../../packages/shared-utils/src/$1',
  },
}
