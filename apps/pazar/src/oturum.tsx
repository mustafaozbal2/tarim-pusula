import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api, oturumDusunce, tokenYaz, tokenYukle, type ProfilYanit } from './api';
import { pushKaydol, type BildirimDurumu } from './push';

interface Oturum {
  hazir: boolean;
  girisli: boolean;
  profil: ProfilYanit | null;
  /** Profil alınamadıysa neden (ağ, sunucu); ekran boş kalmasın. */
  profilHata: string | null;
  bildirim: BildirimDurumu | null;
  okunmamis: number;
  /** Kayıtlı aramalara çıkan yeni ilan sayısı. */
  aramaYeni: number;
  okunmamisYenile: () => Promise<void>;
  bildirimKur: () => Promise<void>;
  girisYapildi: (token: string) => Promise<void>;
  profilYenile: () => Promise<void>;
  cikis: () => Promise<void>;
}

const Ctx = createContext<Oturum | null>(null);

export function OturumSaglayici({ children }: { children: ReactNode }) {
  const [hazir, setHazir] = useState(false);
  const [girisli, setGirisli] = useState(false);
  const [profil, setProfil] = useState<ProfilYanit | null>(null);
  const [profilHata, setProfilHata] = useState<string | null>(null);
  const [bildirim, setBildirim] = useState<BildirimDurumu | null>(null);
  const [okunmamis, setOkunmamis] = useState(0);
  const [aramaYeni, setAramaYeni] = useState(0);
  const jeton = useRef<string | null>(null);

  const profilYenile = useCallback(async () => {
    try {
      setProfil(await api.profil());
      setProfilHata(null);
    } catch (e) {
      setProfilHata((e as Error).message);
    }
  }, []);
  const okunmamisYenile = useCallback(async () => {
    try {
      const s = await api.okunmamis();
      setOkunmamis(s.n);
      setAramaYeni(s.arama);
    } catch {
      // Sayı süs değildir ama ekranı durdurmaz; sonraki odaklanmada yeniden alınır.
    }
  }, []);
  const bildirimKur = useCallback(async () => {
    const b = await pushKaydol(api);
    jeton.current = b.d === 'acik' ? b.jeton : null;
    setBildirim(b);
  }, []);

  useEffect(() => {
    oturumDusunce(() => {
      setGirisli(false);
      setProfil(null);
      setOkunmamis(0);
      setAramaYeni(0);
    });
    void (async () => {
      if (await tokenYukle()) {
        setGirisli(true);
        await profilYenile();
        void okunmamisYenile();
        void bildirimKur();
      }
      setHazir(true);
    })();
  }, [profilYenile, okunmamisYenile, bildirimKur]);

  const deger = useMemo<Oturum>(
    () => ({
      hazir,
      girisli,
      profil,
      profilHata,
      bildirim,
      okunmamis,
      aramaYeni,
      okunmamisYenile,
      bildirimKur,
      profilYenile,
      girisYapildi: async (t) => {
        await tokenYaz(t);
        setGirisli(true);
        await profilYenile();
        void okunmamisYenile();
        void bildirimKur();
      },
      cikis: async () => {
        // Çıkan kişinin bildirimleri bu telefona düşmeye devam etmesin.
        if (jeton.current) await api.pushSil(jeton.current).catch(() => undefined);
        jeton.current = null;
        await api.cikis().catch(() => undefined);
        await tokenYaz(null);
        setGirisli(false);
        setProfil(null);
        setBildirim(null);
        setOkunmamis(0);
        setAramaYeni(0);
      },
    }),
    [
      hazir,
      girisli,
      profil,
      profilHata,
      bildirim,
      okunmamis,
      aramaYeni,
      okunmamisYenile,
      bildirimKur,
      profilYenile,
    ],
  );
  return <Ctx.Provider value={deger}>{children}</Ctx.Provider>;
}

export function useOturum(): Oturum {
  const c = useContext(Ctx);
  if (!c) throw new Error('OturumSaglayici yok');
  return c;
}
