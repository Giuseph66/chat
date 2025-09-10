import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, ReactNode, useEffect, useState } from 'react';
import { db } from '../lib/db';

// Tipo genérico para representar uma instância retornada pela API
export interface Instance {
  id: string;
  name: string;
  // Qualquer outra informação retornada pela API
  [key: string]: any;
}

interface InstanceContextValue {
  selectedInstance: Instance | null;
  setSelectedInstance: (instance: Instance) => void;
}

export const InstanceContext = createContext<InstanceContextValue>({
  selectedInstance: null,
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  setSelectedInstance: () => {},
});

export const InstanceProvider = ({ children }: { children: ReactNode }) => {
  const [selectedInstance, setSelectedInstanceState] = useState<Instance | null>(null);

  const setSelectedInstance = (instance: Instance) => {
    setSelectedInstanceState(instance);
    // Persiste no armazenamento local
    AsyncStorage.setItem('@selectedInstance', JSON.stringify(instance)).catch((e) => {
      console.warn('Não foi possível salvar instância:', e);
    });
    // Se houver um campo de URL, atualiza o db
    if (instance?.baseUrl) {
      db.setApiUrl(instance.baseUrl);
    }
  };

  // Carrega a instância salva ao iniciar o app
  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem('@selectedInstance');
        if (stored) {
          const parsed: Instance = JSON.parse(stored);
          setSelectedInstanceState(parsed);
          if (parsed?.baseUrl) {
            db.setApiUrl(parsed.baseUrl);
          }
        }
      } catch (e) {
        console.warn('Não foi possível carregar instância:', e);
      }
    })();
  }, []);

  return (
    <InstanceContext.Provider value={{ selectedInstance, setSelectedInstance }}>
      {children}
    </InstanceContext.Provider>
  );
}; 