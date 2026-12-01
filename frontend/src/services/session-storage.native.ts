import * as SecureStore from 'expo-secure-store';

const key = 'smile-checkpoint-token';
export const readToken = () => SecureStore.getItemAsync(key);
export const saveToken = (token: string) => SecureStore.setItemAsync(key, token);
export const clearToken = () => SecureStore.deleteItemAsync(key);
