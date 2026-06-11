module.exports = {
  env: {
    node: true,
    es2021: true,
  },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
  ],
  parser: '@typescript-eslint/parser',
  plugins: ['@typescript-eslint'],
  rules: {
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    'no-unused-vars': 'off',
    'no-restricted-syntax': [
      'error',
      {
        selector: "Property[key.name='fontSize']",
        message: "Do not use raw fontSize literals. Use <AppText variant='...'> from the type scale instead.",
      },
      {
        selector: "Property[key.name=/(color|backgroundColor|borderColor|tintColor)$/][value.value=/^#/]",
        message: "Do not use raw hex colors. Use the theme colors instead.",
      }
    ]
  },
};
