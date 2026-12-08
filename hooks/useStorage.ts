
import { useState, useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const useStorage = <T>(key: string, initialValue: T) => {
  const [storedValue, setStoredValue] = useState<T>(initialValue);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStoredValue = useCallback(async () => {
    try {
      setError(null);
      let item: string | null = null;

      if (Platform.OS === 'web') {
        item = localStorage.getItem(key);
      } else {
        item = await AsyncStorage.getItem(key);
      }

      if (item) {
        const parsedValue = JSON.parse(item);
        setStoredValue(parsedValue);
      }
    } catch (error) {
      console.error('Error loading stored value:', error);
      setError(error instanceof Error ? error.message : 'Failed to load data');
    } finally {
      setIsLoading(false);
    }
  }, [key]);

  useEffect(() => {
    loadStoredValue();
  }, [loadStoredValue]);

  const setValue = useCallback(async (value: T | ((val: T) => T)) => {
    try {
      setError(null);
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      
      const serializedValue = JSON.stringify(valueToStore);
      
      if (Platform.OS === 'web') {
        localStorage.setItem(key, serializedValue);
      } else {
        await AsyncStorage.setItem(key, serializedValue);
      }
    } catch (error) {
      console.error('Error storing value:', error);
      setError(error instanceof Error ? error.message : 'Failed to save data');
    }
  }, [key, storedValue]);

  const removeValue = useCallback(async () => {
    try {
      setError(null);
      setStoredValue(initialValue);
      
      if (Platform.OS === 'web') {
        localStorage.removeItem(key);
      } else {
        await AsyncStorage.removeItem(key);
      }
    } catch (error) {
      console.error('Error removing value:', error);
      setError(error instanceof Error ? error.message : 'Failed to remove data');
    }
  }, [key, initialValue]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return [storedValue, setValue, isLoading, error, removeValue, clearError] as const;
};

// Utility functions for batch operations
export const useStorageBatch = () => {
  const setMultipleValues = useCallback(async (items: Record<string, any>) => {
    try {
      if (Platform.OS === 'web') {
        Object.entries(items).forEach(([key, value]) => {
          localStorage.setItem(key, JSON.stringify(value));
        });
      } else {
        const pairs = Object.entries(items).map(([key, value]) => [key, JSON.stringify(value)] as [string, string]);
        await AsyncStorage.multiSet(pairs);
      }
    } catch (error) {
      console.error('Error setting multiple values:', error);
      throw error;
    }
  }, []);

  const getMultipleValues = useCallback(async (keys: string[]) => {
    try {
      if (Platform.OS === 'web') {
        const result: Record<string, any> = {};
        keys.forEach(key => {
          const item = localStorage.getItem(key);
          if (item) {
            result[key] = JSON.parse(item);
          }
        });
        return result;
      } else {
        const items = await AsyncStorage.multiGet(keys);
        const result: Record<string, any> = {};
        items.forEach(([key, value]) => {
          if (value) {
            result[key] = JSON.parse(value);
          }
        });
        return result;
      }
    } catch (error) {
      console.error('Error getting multiple values:', error);
      throw error;
    }
  }, []);

  const removeMultipleValues = useCallback(async (keys: string[]) => {
    try {
      if (Platform.OS === 'web') {
        keys.forEach(key => localStorage.removeItem(key));
      } else {
        await AsyncStorage.multiRemove(keys);
      }
    } catch (error) {
      console.error('Error removing multiple values:', error);
      throw error;
    }
  }, []);

  const getAllKeys = useCallback(async (): Promise<string[]> => {
    try {
      if (Platform.OS === 'web') {
        return Object.keys(localStorage);
      } else {
        return [...(await AsyncStorage.getAllKeys())];
      }
    } catch (error) {
      console.error('Error getting all keys:', error);
      throw error;
    }
  }, []);

  const clearAll = useCallback(async () => {
    try {
      if (Platform.OS === 'web') {
        localStorage.clear();
      } else {
        await AsyncStorage.clear();
      }
    } catch (error) {
      console.error('Error clearing all storage:', error);
      throw error;
    }
  }, []);

  return {
    setMultipleValues,
    getMultipleValues,
    removeMultipleValues,
    getAllKeys,
    clearAll,
  };
};
