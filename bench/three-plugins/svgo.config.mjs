export default {
  plugins: [
    'removeComments',
    'cleanupNumericValues',
    { name: 'convertPathData', params: { applyTransforms: false } },
  ],
};
