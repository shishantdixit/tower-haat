import * as SecureStore from 'expo-secure-store';

/** Where the refresh token lives: the Keychain on iPhone, the Keystore on Android. */
export const tokenStore = {
  get: (key: string) => SecureStore.getItemAsync(key),
  set: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(key),
};
