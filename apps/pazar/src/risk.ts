/**
 * Dolandırıcılık belirtisi (saf, birim testli). Yalnız yazıya bakar, kişiyi suçlamaz ve hiçbir şeyi engellemez:
 * ekranda sakin bir hatırlatma çıkar. Yanlış alarm güveni bozduğu için kural dar tutulur; "kapora istemem",
 * "teslimde havale yaparım" gibi iyi niyetli cümlelerde uyarı çıkmaz.
 */
import { katla } from './bicim';

export type Risk = 'kapora' | 'iban' | 'on-odeme' | 'kod' | 'kart' | 'baglanti';

export const RISK_YAZISI: Record<Risk, string> = {
  kapora: 'Ürünü görmeden kapora göndermeyin.',
  iban: 'Ürünü görüp teslim almadan bu hesaba para göndermeyin.',
  'on-odeme': 'Parayı ürünü teslim alınca verin.',
  kod: 'Telefonunuza gelen kodu ve şifrenizi kimseye söylemeyin.',
  kart: 'Kart numaranızı kimseye yazmayın.',
  baglanti: 'Bu bağlantı Pusula Pazar’a ait değil. Açıp bilgi girmeyin.',
};

const KAPORA = /\b(kapora|kaparo|on odeme|avans|depozito)/;
/** "kapora istemiyorum", "kaporasız", "kapora yok/almam/gerekmez/göndermeyin". */
const KAPORA_YOK =
  /kapora ?siz|kaparo ?siz|(kapora|kaparo|on odeme|avans|depozito)\w*( \w+){0,2} (yok|iste(mi|me)\w*|alm(iyor|am|a)\w*|gerekm\w*|gerek yok|gonderme\w*|vermem?\w*|verme\w*|olmadan|lazim degil)/;

const PARA = '(para|parayi|parani|ucret|ucreti|tutar|tutari|bedel|bedeli|havale|eft|odeme|odemeyi)';
const GONDER = '(gonder|yatir|at|yap|yolla|cikar)';
/** Emir ya da rica: "yapın", "atar mısınız", "gönderirseniz". Birinci kişi ("yaparım") söz verir, istemez. */
const EMIR = `${GONDER}(in|iniz|sana|ar misin\\w*|ir misin\\w*|arsan\\w*|irsan\\w*|irsen\\w*|maniz|meniz|men lazim|man lazim)?`;
const ON_ODEME = new RegExp(
  `\\b(once|onceden|hemen|pesin) ${PARA}( \\w+)? ${EMIR}\\b|\\b${PARA} (once|onceden|hemen|pesin)( \\w+)? ${EMIR}\\b|\\b(hesaba|hesabima|ibana|ibanima)( \\w+){0,2} ${EMIR}\\b`,
);
/** Ödeme teslimden sonraysa olağan alışveriştir. */
const TESLIMDE =
  /teslim(at)?(de|da|ta|inda)|teslim al(inca|diktan)|(urunu|mali) (gorunce|gordukten|alinca|aldiktan)|yerinde/;

const KOD =
  /\b(gelen|sms|dogrulama|onay|guvenlik) (kod|sifre)\w*( \w+){0,3} (yaz|gonder|soyle|at|ver|ilet|paylas)\w*|\bsifre(ni|nizi) (yaz|gonder|soyle|at|ver|ilet)\w*|\bkodu (bana )?(yaz|gonder|soyle|at|ilet)(in|ar misin\w*|er misin\w*|ir misin\w*)?\b/;
/** Uyaran cümle: "gelen kodu kimseye söylemeyin". */
const KOD_UYARISI = /kimseye|(yaz|soyle|gonder|ver|at|ilet|paylas)m[ae]/;

const BAGLANTI = /\b(?:https?:\/\/|www\.)([^\s/?#]+)/gi;
const BIZIM = /(^|\.)(tarimpusula\.onrender\.com|tarim-pusula-api\.onrender\.com|wa\.me)$/;

function luhn(d: string): boolean {
  let t = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2) n = n * 2 > 9 ? n * 2 - 9 : n * 2;
    t += n;
  }
  return t % 10 === 0;
}

/** Yazıdaki kart numarası (16 hane, sağlaması tutan). İlan no, telefon ve tarih kart sayılmaz. */
function kartVar(ham: string): boolean {
  return [...ham.matchAll(/(?<![\dA-Za-z])(?:\d{4}[ -]?){3}\d{4}(?!\d)/g)].some((m) =>
    luhn(m[0].replace(/\D/g, '')),
  );
}

/** Yazıdaki riskler, en önemlisi önce. Risk yoksa boş dizi. */
export function riskler(ham: string): Risk[] {
  const y = katla(ham)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  const l: Risk[] = [];
  if (KOD.test(y) && !KOD_UYARISI.test(y)) l.push('kod');
  if (/\btr ?\d{2}( ?\d){22}\b/.test(y)) l.push('iban');
  else if (kartVar(ham)) l.push('kart');
  if (KAPORA.test(y) && !KAPORA_YOK.test(y)) l.push('kapora');
  if (!l.includes('iban') && ON_ODEME.test(y) && !TESLIMDE.test(y)) l.push('on-odeme');
  if ([...ham.matchAll(BAGLANTI)].some((m) => !BIZIM.test(m[1]!.toLowerCase()))) l.push('baglanti');
  return l;
}

/** Kişinin kendi yazdığında yalnız geri alınamaz sızıntılar uyarılır (kart numarası, onay kodu). */
export function gondermedenUyari(ham: string): string | null {
  if (kartVar(ham)) return RISK_YAZISI.kart;
  if (/\b(kod(um|u)?|sifrem?)\b\D{0,12}\b\d{4,6}\b/.test(katla(ham))) return RISK_YAZISI.kod;
  return null;
}
