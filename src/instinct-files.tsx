import React, { useState } from 'react';

/* Sustituto local de @instinct/files para la versión autoalojada.
   FileRouter no hace falta fuera de la plataforma: es un contenedor directo.
   useLocalState guarda los ajustes en localStorage del navegador. */

export function FileRouter({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}

export function useLocalState<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void, { ready: boolean }] {
    const [value, setValue] = useState<T>(() => {
        try {
            const raw = window.localStorage.getItem(key);
            return raw ? (JSON.parse(raw) as T) : initial;
        } catch {
            return initial;
        }
    });
    const set = (v: T | ((p: T) => T)) => {
        setValue(prev => {
            const next = typeof v === 'function' ? (v as (p: T) => T)(prev) : v;
            try { window.localStorage.setItem(key, JSON.stringify(next)); } catch { /* almacenamiento no disponible */ }
            return next;
        });
    };
    return [value, set, { ready: true }];
}
