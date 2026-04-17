module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      ['feat', 'fix', 'docs', 'chore', 'refactor', 'test', 'style', 'perf', 'ci'],
    ],
    'subject-max-length': [2, 'always', 120],
  },
}
