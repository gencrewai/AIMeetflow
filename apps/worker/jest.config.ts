import type { Config } from 'jest'

const config: Config = {
  moduleFileExtensions: ['ts', 'js', 'json'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@meetflow/shared-types$': '<rootDir>/../../packages/shared-types/src/index.ts',
    '^@meetflow/shared-types/(.*)$': '<rootDir>/../../packages/shared-types/src/$1',
  },
}

export default config
