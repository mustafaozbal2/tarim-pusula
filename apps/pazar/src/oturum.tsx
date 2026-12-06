import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, oturumDusunce, tokenYaz, tokenYukle, type ProfilYanit } from './api';
import { pushKaydol } from './push';

interface Oturum {
  hazir: boolean;
  girisli: boolean;
  profil: ProfilYanit | null;
  girisYapildi: (token: string) => Promise<void>;
  profilYenile: () => Promise<void>;
  cikis: () => Promise<void>;
}

const Ctx = createContext<Oturum | null>(null);

export function OturumSaglayici({ children }: { children: ReactNode }) {
  const [hazir, setHazir] = useState(false);
  const [girisli, setGirisli] = useState(false);
  const [profil, setProfil] = useState<ProfilYanit | null>(null);

  const profilYenile = async () => {
    try {
      setProfil(await api.profil());
    } catch {
      setProfil(null);
    }
  };

  useEffect(() => {
    oturumDusunce(() => {
      setGirisli(false);
      setProfil(null);
    });
    void (async () => {
      if (await tokenYukle()) {
        setGirisli(true);
        await profilYenile();
        void pushKaydol(api);
      }
      setHazir(true);
    })();
  }, []);

  const deger: Oturum = {
    hazir,
    girisli,
    profil,
    profilYenile,
    girisYapildi: async (t) => {
      await tokenYaz(t);
      setGirisli(true);
      await profilYenile();
      void pushKaydol(api);
    },
    cikis: async () => {
      await api.cikis().catch(() => undefined);
      await tokenYaz(null);
      setGirisli(false);
      setProfil(null);
    },
  };
  return <Ctx.Provider value={deger}>{children}</Ctx.Provider>;
}

export function useOturum(): Oturum {
  const c = useContext(Ctx);
  if (!c) throw new Error('OturumSaglayici yok');
  return c;
}
