// SafeAreaProvider waits for native insets before rendering children; use the library's mock.
jest.mock('react-native-safe-area-context', () => {
  return jest.requireActual<{ default: unknown }>('react-native-safe-area-context/jest/mock')
    .default;
});
