"""Deniz, Ece ve Kemal Abi. Kullanım: Blender --background --python tools/blender/karakter.py -- [deniz ece kemal] [--hizli]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import *

H8 = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)], F)
KIM = {
    'deniz': dict(S=1.0, bas=1.0, hf=40, kf=55, gobek=0.0, omuz=1.0, mont='#D2920E', pan='#1F2A44', bot='#4A3425', eldiven='#5A3A22', ten='#D9A384', sac='#2A1B13', atki='#B9AA8C', bere='#7A1F2E',
                  ucgen=dict(mont=12600, pan=5200, bot=2600, el=5200, ten=2300, sac=500, bere=3000, gozluk=1300, cam=300, canta=3600, atki=1300), boy=2048),
    'ece': dict(S=0.895, bas=1.07, hf=40, kf=50, gobek=-0.012, omuz=0.93, mont='#1FA7A0', pan='#3A3F52', bot='#6B4A3A', eldiven='#A85A2C', ten='#E3B092', sac='#4A2C1A', atki='#C98A3A', bere='#E4DCCB',
                ucgen=dict(mont=5200, pan=1900, bot=1000, el=2200, ten=3000, goz=300, sac=1300, bere=1100, atki=500), boy=1024),
    'kemal': dict(S=0.99, bas=1.0, hf=12, kf=18, gobek=0.045, omuz=1.06, mont='#2C4030', pan='#33322F', bot='#241C17', eldiven='#3E3A35', ten='#C48C6B', sac='#77736E', atki='#6E5F4C', bere='#4B4238',
                  ucgen=dict(mont=5200, pan=2000, bot=1000, el=2200, ten=3000, goz=300, sac=700, bere=1100, atki=500), boy=1024),
}

GOZ = v(.0310, .0010, -.0745)
# ------------------------------------------------------------------ iskelet
def iskelet(c):
    S, K, E = c['S'], {}, {}
    def ek(ad, ana, p): K[ad] = (ana, np.asarray(p, F))
    ek('kalca', None, (0, .96, 0)); ek('bel', 'kalca', (0, 1.05, .004)); ek('sirt', 'bel', (0, 1.17, .012)); ek('gogus', 'sirt', (0, 1.29, .012))
    ek('boyun', 'gogus', (0, 1.475, .012)); ek('bas', 'boyun', (0, 1.56, -.004)); ek('ponpon', 'bas', (0, 1.75, .018))
    ek('kapak', 'bas', v(0, 1.628, -.006) + GOZ * v(0, 1, 1) * c['bas']); ek('canta', 'gogus', (0, 1.37, .17)); ek('cantaAlt', 'canta', (0, 1.20, .235)); ek('sac1', 'bas', (0, 1.53, .085)); ek('sac2', 'sac1', (0, 1.43, .115))
    hf, kf = math.radians(c['hf']), math.radians(c['kf'])
    for t, s in (('L', -1), ('R', 1)):
        om = v(s * .176 * c['omuz'], 1.40, .008); u = birim(v(s * .55, -.75, -.36)); w = birim(u + v(-.30 * s, .1, -.62)); di = om + .282 * u; bi = di + .25 * w
        ek('kopru' + t, 'gogus', (s * .03, 1.41, -.015)); ek('omuzY' + t, 'kopru' + t, om); ek('ustkol' + t, 'kopru' + t, om); ek('ustkolB' + t, 'ustkol' + t, om + .15 * u)
        ek('dirsekY' + t, 'ustkol' + t, di); ek('onkol' + t, 'ustkol' + t, di); ek('onkolB' + t, 'onkol' + t, di + .14 * w); ek('el' + t, 'onkol' + t, bi)
        n = v(-s, -.25, 0); n = birim(n - w * float(n @ w)); b = np.cross(w, n); b = birim(b if b[1] - b[2] > 0 else -b)
        for ad, dt, dw, L in (('i', .031, .086, (.036, .024, .02)), ('o', .0105, .090, (.040, .027, .021)), ('y', -.0105, .086, (.037, .025, .02)), ('k', -.030, .078, (.029, .019, .018))):
            p = bi + b * dt + w * dw; a = .12; ana = 'el' + t
            for k in range(3): ek(f'{ad}{k + 1}{t}', ana, p); ana = f'{ad}{k + 1}{t}'; p = p + L[k] * (w * math.cos(a) + n * math.sin(a) + b * dt * .6); a += .2
            E[f'{ad}{t}'] = p
        p = bi + b * .026 + w * .022 + n * .010; ana = 'el' + t
        for k, (L, d) in enumerate(((.042, w * .62 + b * .62 + n * .35), (.030, w * .8 + b * .42 + n * .3), (.024, w * .9 + b * .25 + n * .3))): ek(f'b{k + 1}{t}', ana, p); ana = f'b{k + 1}{t}'; p = p + L * birim(d)
        E['b' + t] = p; E['w' + t], E['n' + t], E['b_' + t] = w, n, b
        ka = v(s * .092, .925, 0); ab = math.sin(math.radians(7)); d = birim(v(s * ab, -math.cos(hf), -math.sin(hf))); a = hf - kf; q = birim(v(s * .035, -math.cos(a), -math.sin(a)))
        di = ka + .43 * d; bi = di + .41 * q; f = v(0, math.sin(a), -math.cos(a)); f = birim(f - q * float(f @ q))
        ek('kalcaY' + t, 'kalca', ka); ek('uyluk' + t, 'kalca', ka); ek('dizY' + t, 'uyluk' + t, di); ek('baldir' + t, 'uyluk' + t, di); ek('ayak' + t, 'baldir' + t, bi); ek('parmak' + t, 'ayak' + t, bi + q * .05 + f * .115)
        E['q' + t], E['f' + t] = q, f
        ek('etekOn' + t, 'kalca', (s * .10, 1.0, -.11)); ek('etekYan' + t, 'kalca', (s * .17, 1.0, .01)); ek('etekArka' + t, 'kalca', (s * .09, 1.0, .12))
    for a in K: K[a] = (K[a][0], K[a][1] * S)
    for a in E: E[a] = E[a] * (S if len(a) == 2 and a[0] in 'ioykb' else 1)
    return K, E

class Kisi:
    def __init__(s, ad): s.ad, s.c = ad, KIM[ad]; s.S = s.c['S']; s.K, s.E = iskelet(s.c); s.P = {k: x[1] / s.S for k, x in s.K.items()}; s.BC = s.P['bas'] + v(0, .068, -.002); s.hb = s.c['bas'] / 1.0
    # Gövde ölçüleri birim boyda çalışır; en sonda S ile büyütülür.
    def govde(s, p, dis=0.0):
        g = s.c['gobek']; y = p[:, 1]
        ys = [.84, .90, 1.0, 1.10, 1.20, 1.30, 1.37, 1.425, 1.465, 1.50, 1.60]
        W = ara_deger(y, ys, np.array([.180, .190 + g * .3, .184 + g * .6, .180 + g * .5, .186 + g * .3, .190, .180, .158, .121, .090, .083]) * np.array([1] * 5 + [s.c['omuz']] * 3 + [1] * 3))
        D = ara_deger(y, ys, np.array([.150, .156, .147 + g, .143 + g, .146 + g * .6, .146, .136, .116, .098, .088, .085]))
        C = ara_deger(y, ys, np.array([.004, .004, .002 - g, .004 - g, .010 - g * .5, .014, .017, .017, .012, .004, -.004]))
        x, z = p[:, 0], p[:, 2] - C; e = 2.35; r = np.sqrt(x * x + z * z) + 1e-6; ro = ((np.abs(x) / W) ** e + (np.abs(z) / D) ** e) ** (1 / e)
        return (r - r / np.maximum(ro, 1e-4)) * .93 - dis
    def kol(s, p, t, dis=0.0, kisa=0.0):
        o, d, b = s.P['ustkol' + t], s.P['onkol' + t], s.P['el' + t]; w = birim(b - d); b = b - w * kisa; k = 1 + s.c['gobek'] * 2
        return smin(konik(p, o, d, (.075 if s.ad != 'kemal' else .064) * k + dis, .062 * k + dis), konik(p, d, b, .061 * k + dis, .047 * k + dis), .025)
    def kol_s(s, p, t):
        o, d, b = s.P['ustkol' + t], s.P['onkol' + t], s.P['el' + t]; L1 = np.linalg.norm(d - o); L2 = np.linalg.norm(b - d); w = birim(b - d); u = birim(d - o)
        a1, a2 = (p - o) @ u, (p - d) @ w; e = np.clip((p - d) @ birim(w + u) / .05 * .5 + .5, 0, 1); return np.where(e < .5, 0, 0) + a1 * (1 - e) + (a2 + L1) * e, L1, L1 + L2
    def bacak_s(s, p, t):
        o, d, b = s.P['uyluk' + t], s.P['baldir' + t], s.P['ayak' + t]; L1 = np.linalg.norm(d - o); w = birim(b - d); u = birim(d - o)
        e = np.clip((p - d) @ birim(w + u) / .06 * .5 + .5, 0, 1); return ((p - o) @ u) * (1 - e) + ((p - d) @ w + L1) * e, L1, L1 + np.linalg.norm(b - d)

# ------------------------------------------------------------------ parçalar
def renk_yay(n, h): return np.repeat(H8(h)[None], n, 0)
def mont(s):
    c = s.c; sis = s.ad != 'kemal'; vok = .0026 if s.ad == 'deniz' else .0036
    et = lambda p: .872 + .012 * np.clip(-p[:, 2] / .14, -1, 1) - (0 if sis else .055)
    yk = lambda p: 1.556 + .10 * np.clip(p[:, 2] - .0, -.1, .1)
    def sdf(p):
        d = s.govde(p); k = np.minimum(s.kol(p, 'L', 0, .006), s.kol(p, 'R', 0, .006)); d = smin(d, k, .045 if sis else .075)
        d = smax(d, et(p) - p[:, 1], .02); d = smax(d, p[:, 1] - yk(p) + .012, .008)
        ic = np.sqrt((p[:, 0] / .066) ** 2 + ((p[:, 2] - .0) / .070) ** 2) - 1; return smax(d, -np.maximum(ic * .066, 1.515 - p[:, 1]), .006)
    V, Q = ag(sdf, (-.52, .78, -.52), (.52, 1.64, .27), vok); N = normaller(V, Q); p = V; y = p[:, 1]
    dg = s.govde(p); dk = {t: s.kol(p, t, 0, .006) for t in 'LR'}; kk = np.minimum(dk['L'], dk['R']); kolda = yumusak(-.012, .012, dg - kk); aci = np.arctan2(p[:, 0], -p[:, 2])
    dikis_kol = np.exp(-((dg - kk) / .0045) ** 2) * (np.abs(p[:, 0]) > .1); yer = np.zeros(len(p), F); renk = renk_yay(len(p), c['mont']); kav = np.zeros(len(p), F)
    # Kollar boyunca
    t_ = np.where(p[:, 0] < 0, 0, 1); sk = np.zeros(len(p), F); ak = np.zeros(len(p), F)
    for i, t in enumerate('LR'):
        m = t_ == i; q, L1, L = s.kol_s(p[m], t); sk[m] = q; o = s.P['ustkol' + t]; u = birim(s.P['onkol' + t] - o); y1 = birim(np.cross(u, v(0, 0, 1))); y2 = np.cross(u, y1); r = p[m] - o; ak[m] = np.arctan2(r @ y1, r @ y2)
    kr = np.where(kolda > .5, ak * .068, aci * .18); al = np.where(kolda > .5, sk, y)
    # Kapitone boğumlar
    bant = np.zeros(len(p), F)
    for t, sg in (('L', -1), ('R', 1)):
        on = (np.abs(p[:, 0] - sg * (.112 + .004 * np.clip((1.32 - y) / .2, 0, 1))) < .021) & (y > 1.10) & ~((p[:, 2] > .05) & (y < 1.345)); alt = (np.abs(y - (1.105 - .25 * np.clip(p[:, 2], -.2, .2) * .4)) < .011) & (np.abs(p[:, 0]) > .085) & (p[:, 2] > -.17)
        bant = np.maximum(bant, ((on | alt) & (kolda < .5)).astype(F))
    if s.ad != 'deniz': bant[:] = 0
    bant_y = komsu_ort(V, Q, bant[:, None], 4)[:, 0]
    if sis:
        hG, hK = .074, .070; dal = .006 * gur(aci * 1.8, y * 3, 0, 5)
        fG = ((y - .915 + dal) / hG); fK = (sk - .035 + .005 * gur(ak * 1.3, sk * 9, t_, 6)) / hK
        prof = lambda f: np.power(np.clip(1 - np.abs(2 * (f - np.floor(f)) - 1) ** 2.6, 0, 1), .62)
        L = s.kol_s(p[:1], 'R')[2]; altB = yumusak(.905, .925, y); fG = np.where(y > 1.4955, (y - 1.4955) / .052 + 8, fG); ustB = yumusak(1.553, 1.545, y); kB = yumusak(L - .035, L - .055, sk)
        puf = (prof(fG) * altB * ustB) * (1 - kolda) + prof(fK) * kB * kolda * .85
        dikis = np.where(kolda > .5, np.abs(fK - np.round(fK)) * hK, np.abs(fG - np.round(fG)) * hG); dikis = np.where(kolda > .5, np.where(sk > L - .045, .02, dikis), np.where((y < .905) | (y > 1.55), .02, dikis))
        yakin = np.exp(-dikis / .018); kir = 1 - np.abs(gur(kr / .0125, al / .055, t_ * 3 + kolda.round() * 7, 11)); kir2 = 1 - np.abs(gur(kr / .027, al / .075, t_ + 3, 12))
        yer += .0185 * puf * (1 - .72 * bant_y) - .005 + (kir ** 3 * .0042 + kir2 ** 2 * .0055) * yakin * (.4 + .6 * puf); yer += .0055 * g3(p, 15, 21) * puf + .0012 * g3(p, 60, 22) * puf
        kav = np.maximum(kav, np.exp(-(dikis / .0035) ** 2)); lastik = np.where(kolda > .5, 1 - kB, 1 - altB)
    else:
        lastik = np.where(kolda > .5, yumusak(.0, .02, sk - s.kol_s(p[:1], 'R')[2] + .03), 0) * 0; dikis = np.full(len(p), .1, F)
        kat = 1 - np.abs(gur(kr / .06, al / .024 + kr * 6, t_ * 5, 31)); kat2 = 1 - np.abs(gur(kr / .05 + al * 7, al / .06, t_ * 2, 32)); yk_ = np.clip(kolda * yumusak(.06, .16, sk) + .35 + .5 * yumusak(1.12, .98, y), 0, 1)
        yer += (kat ** 4 * .0075 + kat2 ** 3 * .006) * yk_ - .003 + .002 * g3(p, 25, 33)
        for yy in (1.02,): kav = np.maximum(kav, np.exp(-((y - yy) / .003) ** 2) * (1 - kolda) * .8)
        cep = np.abs(np.maximum(np.abs(np.abs(p[:, 0]) - .098) - .058, np.abs(y - np.where(y > 1.1, 1.235, .935)) - np.where(y > 1.1, .05, .062))) * 1.0; cepte = (p[:, 2] < -.02) & (kolda < .3) & (np.abs(p[:, 0]) < .17)
        kav = np.maximum(kav, np.exp(-(cep / .0028) ** 2) * cepte); yer += .004 * cepte * ((np.abs(np.abs(p[:, 0]) - .098) < .058) & (np.abs(y - np.where(y > 1.1, 1.235, .935)) < np.where(y > 1.1, .05, .062)))
    yer += lastik * .0016 * np.sin(kr / .0042 * 2 * math.pi * .5) - lastik * .002
    # Fermuar, omuz dikişi
    fz = (p[:, 2] < -.02) & (kolda < .4) & (y < 1.57); fr = np.exp(-(p[:, 0] / .0085) ** 4) * fz; yer = yer * (1 - fr * .8) + fr * .001; dis = np.exp(-(p[:, 0] / .0042) ** 4) * fz
    yer -= dikis_kol * (.005 if sis else .0015); kav = np.maximum(kav, dikis_kol); yer = np.where(bant > 0, np.minimum(yer, .001), yer)
    V = V + N * yer[:, None].astype(F)
    # Renk
    ben = g3(p, 6, 41, 3); ince = g3(p, 45, 42, 2); L_ = 1 + .07 * ben + .05 * ince - .42 * kav
    if sis: L_ += .07 * (prof(np.where(kolda > .5, fK, fG)) - .5); ipl = (np.sin(kr / .0045 * math.pi) > -.2) & (np.abs(dikis - .0035) < .0013); L_ = np.where(ipl, L_ * 1.13, L_)
    asin = yumusak(.35, .8, g3(p, 11, 44, 3)) * np.where(kolda > .5, yumusak(.42, .55, sk) * .8 + .15, yumusak(1.0, .88, y) * .6 + .1)
    renk = renk * L_[:, None]; gri = renk.mean(1, keepdims=True); renk = renk + (gri * v(1.05, 1, .92) * .92 - renk) * (asin * .5)[:, None]
    kir_ = yumusak(.1, .7, g3(p, 8, 45, 3)) * np.where(kolda > .5, yumusak(.45, .54, sk), yumusak(.96, .87, y)); renk *= (1 - .3 * kir_)[:, None]
    koyu = H8('#3B2E1C') if s.ad == 'deniz' else (H8('#14524F') if s.ad == 'ece' else H8('#1A241C')); renk = renk + (koyu - renk) * (lastik * .75)[:, None]
    renk = renk + (koyu * .8 - renk) * (fr * .9)[:, None]; dis_ = dis * (np.sin(y / .0042 * math.pi) > 0); renk = renk + (H8('#B89A5A') - renk) * (dis_ * .9)[:, None]
    ic = (y > 1.50) & (np.hypot(p[:, 0], p[:, 2]) < .076); renk[ic] = koyu * .9
    a = s.P; uT, pT = silindir_uv(p, v(0, 0, 0), v(0, 1, 0), v(0, 0, -1), .19); uv = uT.copy()
    m = kolda > .5; uv[m] = np.stack([ak[m] * .07 + 3, sk[m]], 1); per = np.where(m, 2 * math.pi * .07, pT)
    sert = np.clip(1 - bant_y * 1.0, 0, 1) * (1 - lastik) * (puf if sis else .4)
    gizli = (s.govde(p, 0) < -.03) & (kk < -.03) | ((y < .885) & (s.govde(p) < -.035))
    def w(p, W):
        W.govde(p); W.etek(p)
        for t in 'LR': W.kol(p, t, yumusak(-.02, .02, s.govde(p) - s.kol(p, t, 0, .006)))
    return dict(ad='mont', V=V, Q=Q, renk=renk, uv=uv, per=per, w=w, mal=(.62 if sis else .85, .35, 0 if sis else 3), kar=1, titre=sert, gizli=gizli, onem=1.0)
def bantlar(s):
    """Çanta askıları: mont yüzeyini izleyen şeritler"""
    def bolge(p, k=0):
        y = p[:, 1]; d = np.full(len(p), 9., F)
        for sg in (-1, 1):
            x0 = sg * (.112 + .004 * np.clip((1.32 - y) / .2, 0, 1)); a = np.maximum(np.abs(p[:, 0] - x0) - .0185, np.maximum(1.105 - y, y - 1.468)); a = np.where((p[:, 2] > .05), np.maximum(a, 1.34 - y), a); d = np.minimum(d, a)
            b = np.maximum(np.maximum(np.abs(y - (1.105 - .1 * np.clip(p[:, 2], -.2, .2))) - .0095, .095 - sg * p[:, 0]), -.17 - p[:, 2]); d = np.minimum(d, b)
        return d
    def sdf(p):
        k = np.minimum(s.kol(p, 'L', 0, .006), s.kol(p, 'R', 0, .006)); g = smin(s.govde(p), k, .045)
        return np.maximum(smax(np.abs(g - .0065) - .0042, bolge(p), .003), s.govde(p) - .022)
    V, Q = ag(sdf, (-.27, 1.06, -.24), (.27, 1.54, .24), .0025); p = V; uv, per = silindir_uv(p, v(0, 0, 0), v(0, 1, 0), v(0, 0, -1), .19)
    r = renk_yay(len(p), '#6E5F3E') * (1 + .1 * g3(p, 60, 1) - .35 * np.exp(-(np.abs(bolge(p) + .004) / .0012) ** 2))[:, None]; tok = (np.abs(p[:, 1] - 1.19) < .014) & (p[:, 2] < 0); r[tok] = H8('#8C8272')
    def w(p, W): W.govde(p)
    return dict(ad='bant', V=V, Q=Q, renk=r, uv=uv, per=np.full(len(p), per), w=w, mal=(.9, .3, 3), kar=.5, titre=np.zeros(len(p)), gizli=s.govde(p) < -.002, onem=.8, butce=1000)
def pantolon(s):
    c = s.c; P = s.P
    def sdf(p):
        d = smin(elips(p, v(0, .945, .004), (.156, .12, .118)), np.minimum(kure(p, v(-.07, .895, .038), .086), kure(p, v(.07, .895, .038), .086)), .04); b = 9.
        for t in 'LR':
            u, z, a = P['uyluk' + t], P['baldir' + t], P['ayak' + t]; q = s.E['q' + t]; b = np.minimum(b, smin(konik(p, u, z, .096, .070), smax(konik(p, z, a, .070, .071), (p - a) @ q - .012, .01), .035))
        return smax(smin(d, b, .045), p[:, 1] - 1.03, .01)
    zm = min(P['baldirL'][2], P['ayakL'][2]) - .13; V, Q = ag(sdf, (-.33, min(P['ayakL'][1], .1) - .06, zm), (.33, 1.06, .2), .0034 if s.ad == 'deniz' else .0045); N = normaller(V, Q); p = V; ti = (p[:, 0] > 0).astype(int)
    sb, ab = np.zeros(len(p), F), np.zeros(len(p), F)
    for i, t in enumerate('LR'):
        m = ti == i; sb[m], L1, L = s.bacak_s(p[m], t); o = P['uyluk' + t]; u = birim(P['baldir' + t] - o); q = birim(P['ayak' + t] - P['baldir' + t]); y1 = v(1, 0, 0); r = p[m] - np.where((sb[m] < L1)[:, None], o + u * sb[m][:, None], P['baldir' + t] + q * (sb[m] - L1)[:, None]); f1, f2 = np.cross(y1, u), np.cross(y1, q); e = yumusak(L1 - .05, L1 + .05, sb[m]); ab[m] = np.arctan2(r[:, 0], (r @ f1) * (1 - e) + (r @ f2) * e)
    kr = ab * .075; diz = np.exp(-((sb - L1) / .07) ** 2); bilek = yumusak(L - .16, L - .02, sb); kas = np.exp(-((sb - .06) / .07) ** 2)
    kat = 1 - np.abs(gur(kr / .055, sb / .02 + np.sin(ab) * 1.2, ti * 5, 51)); kat2 = 1 - np.abs(gur(kr / .04 + sb * 9, sb / .055, ti * 3, 52)); kat3 = 1 - np.abs(gur(kr / .022, sb / .11, ti * 7, 53))
    yer = kat ** 4 * (.004 + .0085 * diz * (.5 - .5 * np.cos(ab)) + .010 * bilek + .005 * kas) + kat2 ** 3 * .006 + kat3 ** 3 * .0035 + .003 * g3(p, 14, 54)
    yan = np.abs(np.abs(ab) - math.pi / 2) * .075 * ((np.sin(ab) > 0) == (ti == 1)); yan = np.where((np.sin(ab) > 0) == (ti == 1), np.abs(np.abs(ab) - math.pi / 2) * .075, .05); kav = np.exp(-(yan / .003) ** 2)
    yama = np.maximum(np.abs(ab) * .075 - .062, np.abs(sb - L1 - .01) - .10); yer += .002 * (yama < 0); kav = np.maximum(kav, np.exp(-(yama / .0028) ** 2)); paca = np.abs(sb - L + .025); kav = np.maximum(kav, np.exp(-(paca / .0028) ** 2))
    V = V + N * (yer - .004 - .003 * kav)[:, None].astype(F); r = renk_yay(len(p), c['pan']); L_ = 1 + .10 * g3(p, 7, 55, 3) + .06 * g3(p, 50, 56) - .4 * kav + .06 * kat ** 6; r = r * L_[:, None]
    r = r + (H8('#2A2F3C') * (.8 if s.ad == 'deniz' else 1) - r) * ((yama < 0) * .6)[:, None]; asin = yumusak(.2, .7, g3(p, 16, 57, 3)) * np.clip(diz + bilek, 0, 1); r = r + (r.mean(1, keepdims=True) * 1.5 + .04 - r) * (asin * .22)[:, None]
    uv = np.stack([kr + ti * 2, sb], 1)
    def w(p, W): W.kalca_bacak(p)
    return dict(ad='pan', V=V, Q=Q, renk=r, uv=uv, per=np.full(len(p), 2 * math.pi * .075), w=w, mal=(.82, .10, 0 if s.ad == 'deniz' else 3), kar=.55, titre=np.zeros(len(p)), gizli=(s.govde(p) < -.012) & (p[:, 1] > .905), onem=.8)
def botlar(s):
    L = []
    for i, t in enumerate('LR'):
        a, q, f = s.P['ayak' + t], s.E['q' + t], s.E['f' + t]; sg = i * 2 - 1; x = np.cross(q, f); x = birim(x if x[0] > 0 else -x); R = np.stack([x, -q, f], 1)
        def yerel(p): return (p - a) @ R
        def ust(l):
            m = l * v(1, 1, 1); d = konik(m, v(0, -.040, -.030), v(sg * .006, -.052, .10), .041, .042); d = smin(d, elips(m, v(sg * .004, -.058, .135), (.047, .036, .058)), .03)
            d = smin(d, konik(m, v(0, -.02, -.012), v(0, .12, -.014), .049, .058), .035); return smax(smax(d, -.074 - l[:, 1], .006), l[:, 1] - .125, .01)
        def taban(l):
            z = l[:, 2]; g = ara_deger(z, [-.08, -.05, 0, .06, .12, .17, .2], [.028, .040, .038, .040, .050, .036, .02]); d = np.maximum(np.abs(l[:, 0] - sg * .004) - g, np.abs(z - .058) - .138); dis = (np.abs(np.sin(z / .016 * math.pi)) < .45) & (np.abs(l[:, 0]) > .012)
            return smax(d, np.abs(l[:, 1] + .080) - .0135 + .005 * (dis & (l[:, 1] < -.083)), .004)
        def sdf(p): l = yerel(p); return np.minimum(ust(l), taban(l))
        V, Q = ag(sdf, a - .26, a + .26, .0028 if s.ad == 'deniz' else .004); N = normaller(V, Q); l = yerel(V); du, dt = ust(l), taban(l); alt = dt < du; dil = np.abs(l[:, 0]) < .017; bag = (l[:, 2] > .02) & (l[:, 1] > -.045) & (l[:, 1] < .10)
        egik = l[:, 1] + l[:, 2] * .6; bc = bag & (np.abs(l[:, 0]) < .024) & (np.abs(((egik / .02) % 1) - .5) < .17) & ~alt; kat = 1 - np.abs(gur(l[:, 0] / .03, egik / .012, i, 61)); byk = np.exp(-((egik - .02) / .05) ** 2); yer = np.where(alt, 0, .003 * kat ** 3 * byk + .0012 * g3(V, 40, 62) + .0035 * bc - .0015 * (dil & bag & ~bc))
        dk = np.minimum(np.abs(l[:, 2] - .085 + .5 * np.abs(l[:, 0])), np.abs(l[:, 2] + .045)); kav = np.exp(-(dk / .0025) ** 2) * ~alt * (l[:, 1] < -.01); V2 = V + N * (yer - .002 * kav)[:, None].astype(F)
        r = renk_yay(len(V), s.c['bot']) * (1 + .16 * g3(V, 14, 63, 3) + .1 * g3(V, 70, 64) - .4 * kav)[:, None]; asn = yumusak(.1, .6, g3(V, 22, 65, 3)) * yumusak(.09, .17, l[:, 2]); r = r + (H8('#9A7C5C') - r) * (asn * .5)[:, None]; r[alt] = H8('#1E1C1B') * (1 + .15 * g3(V[alt], 30, 66))[:, None]; r[bc] = H8('#C9A25A') * .8
        L.append((V2, Q, r, np.stack([l[:, 0] + l[:, 1], l[:, 2]], 1)))
    V, Q = birlestir([(a, b) for a, b, _, _ in L]); p = V
    def w(p, W): W.ayak(p)
    return dict(ad='bot', V=V, Q=Q, renk=np.concatenate([a[2] for a in L]), uv=np.concatenate([a[3] for a in L]), per=np.full(len(p), 99.), w=w, mal=(.55, .1, 2), kar=.8, titre=np.zeros(len(p)), gizli=np.zeros(len(p), bool), onem=.7)
def eller(s):
    L = []; zincir = []
    for t in 'LR':
        e, w_, n, b = s.P['el' + t], s.E['w' + t], s.E['n' + t], s.E['b_' + t]; ks = []
        for ad in 'ioykb':
            j = [s.P[f'{ad}{k}{t}'] for k in (1, 2, 3)] + [s.E[ad + t] / s.S]; r = dict(i=.0125, o=.013, y=.0125, k=.0112, b=.0145)[ad]; ks.append((ad, j, r))
        zincir.append(ks); R = np.stack([b, n, w_], 1)
        def sdf(p):
            l = (p - e) @ R; d = kutu(l, v(-.001, .001, .052), (.041, .0165, .040), .015); d = smin(d, kutu(l, v(0, 0, .012), (.028, .019, .03), .017), .02); d = smin(d, konik(l, v(0, 0, -.055), v(0, 0, .005), .037, .030), .015); d = smin(d, elips(l, v(.022, .012, .036), (.018, .014, .03)), .012); pr = None
            for ad, j, r in ks:
                f = np.minimum(np.minimum(konik(p, j[0], j[1], r * 1.08, r), konik(p, j[1], j[2], r, r * .96)), konik(p, j[2], j[3] - birim(j[3] - j[2]) * r * .6, r * .96, r * .86))
                if ad == 'b': d = smin(d, f, .014)
                else: pr = f if pr is None else smin(pr, f, .0025)
            return smin(d, pr, .010)
        V, Q = ag(sdf, e - .27, e + .27, .0019 if s.ad == 'deniz' else .003); N = normaller(V, Q); l = (V - e) @ R; sr = np.maximum.reduce([np.exp(-((V - j[k]) @ birim(j[k] - j[k - 1]) / .0035) ** 2) * (np.linalg.norm(V - j[k], axis=1) < r * 1.7) for ad, j, r in ks for k in (1, 2)])
        dik = np.exp(-(np.abs(l[:, 1] + .004) / .0016) ** 2) * (l[:, 2] > .0) * (np.abs(l[:, 0]) > .03); cz = sum(np.exp(-(np.abs(l[:, 0] - x + .1 * (l[:, 2] - .05)) / .0022) ** 2) for x in (-.02, 0, .02)) * (l[:, 1] < -.008) * yumusak(.025, .04, l[:, 2]) * yumusak(.085, .075, l[:, 2]); lb = np.exp(-((l[:, 2] - .002) / .006) ** 2)
        kir = 1 - np.abs(gur(V[:, 0] / .012, V[:, 1] / .012, V[:, 2] / .012, 71)); V2 = V + N * (.0016 * kir ** 4 - .0016 * sr - .001 * dik + .0018 * cz - .003 * lb + .0006 * g3(V, 90, 72))[:, None].astype(F)
        r = renk_yay(len(V), s.c['eldiven']) * (1 + .2 * g3(V, 18, 73, 3) + .1 * g3(V, 90, 74) - .3 * sr - .35 * dik)[:, None]; asn = yumusak(.0, .6, g3(V, 30, 75)) * (np.clip(-l[:, 1] / .02, 0, 1) * .4 + yumusak(.1, .16, l[:, 2]) * .6); r = r + (H8('#A67C50') - r) * (asn * .45)[:, None]
        L.append((V2, Q, r, np.stack([l[:, 0] + l[:, 1], l[:, 2]], 1)))
    V, Q = birlestir([(a, b) for a, b, _, _ in L]); nL = len(L[0][0])
    def w(p, W): W.el(p, zincir)
    gz = np.zeros(len(V), bool)
    for i, t in enumerate('LR'):
        d = birim(s.P['el' + t] - s.P['onkol' + t]); gz |= ((V - s.P['el' + t]) @ d < -.035) & (np.arange(len(V)) // nL == i if False else np.linalg.norm(V - s.P['el' + t], axis=1) < .12)
    return dict(ad='el', V=V, Q=Q, renk=np.concatenate([a[2] for a in L]), uv=np.concatenate([a[3] for a in L]), per=np.full(len(V), 99.), w=w, mal=(.5, .12, 2), kar=.25, titre=np.zeros(len(V)), gizli=gz, onem=.9)
def bas_l(s, p): return (p - s.BC) / s.hb
def yuz_sdf(s, l):
    x = np.abs(l[:, 0]); m = np.stack([x, l[:, 1], l[:, 2]], 1); km = s.ad == 'kemal'
    d = elips(m, v(0, .030, .012), (.0755, .092, .096)); d = smin(d, elips(m, v(0, -.030, -.022), (.060, .082, .066)), .02); d = smin(d, konik(m, v(.046, -.062, .000), v(.010, -.099, -.072), .021, .0165), .022)
    d = smin(d, kure(m, v(.042, -.026, -.056), .0235), .018); d = smin(d, konik(m, v(.0, .021, -.085), v(.036, .022, -.074), .0095, .010), .014); d = smin(d, elips(m, v(0, -.097, -.0735), (.021, .017, .0145)), .022)
    g = smax(d, -kure(m, v(.031, .0005, -.0975), .0150), .013); b = konik(m, v(0, .010, -.090), v(0, -.032, -.1085), .0065, .0100 if km else .0088); b = smin(b, elips(m, v(.0105, -.037, -.096), (.0078, .0068, .0095)), .006); g = smin(g, b, .010)
    m2 = m - np.stack([0 * x, 5.5 * x * x, 6 * x * x], 1); ust = elips(m2, v(.0070, -.0605, -.0882), (.0185, .0044, .0066)); alt = elips(m2, v(0, -.0685, -.0868), (.0195, .0052, .0068)); g = smin(g, np.minimum(ust, alt), .0055); g = smax(g, -elips(m2, v(0, -.0643, -.0965), (.0235, .0009, .0105)), .0022)
    k = elips(m, v(.0765, -.006, .012), (.0085, .029, .0175), None); k = smax(k, -elips(m, v(.0835, -.004, .008), (.005, .018, .009)), .004); g = smin(g, k, .006); g = smin(g, konik(m, v(0, -.05, .030), v(0, -.18, .012), .053, .056), .025); return g
def ten(s):
    km, ec = s.ad == 'kemal', s.ad == 'ece'
    def kapak(l):
        x = np.abs(l[:, 0]); m = np.stack([x, l[:, 1], l[:, 2]], 1) - GOZ; r = np.linalg.norm(m, axis=1); u = m[:, 0] / .0135; y = m[:, 1]; ac = (.0044 if ec else .0034) * np.sqrt(np.clip(1 - u * u, 0, 1)); aciklik = np.maximum(np.abs(y - .0006) - ac, m[:, 2] + .003); return smax(np.abs(r - .0136) - .0011, -aciklik * .8, .001)
    def sdf(p): l = bas_l(s, p); return smin(yuz_sdf(s, l), kapak(l), .0035) * s.hb
    C = s.BC; V, Q = ag(sdf, C + v(-.1, -.19, -.135) * s.hb, C + v(.1, .14, .125) * s.hb, .0015 if s.ad != 'x' else .002); N = normaller(V, Q); l = bas_l(s, V); x = np.abs(l[:, 0]); m = np.stack([x, l[:, 1], l[:, 2]], 1)
    yer = .0004 * g3(V, 160, 81); G = lambda c, r: np.exp(-(np.linalg.norm((m - v(*c)) / v(*r), axis=1)) ** 2)
    if km: yer -= .0011 * np.exp(-((m[:, 1] - .045 - .004 * np.cos(x * 60)) % .013 / .0022 - 2) ** 2) * (m[:, 1] > .035) * (l[:, 2] < -.05); yer -= .0022 * np.exp(-(np.abs((x - .026) + (m[:, 1] + .05) * .45) / .0025) ** 2) * (np.abs(m[:, 1] + .045) < .025) * (l[:, 2] < -.06)
    r = renk_yay(len(V), s.c['ten']); al = np.clip(G((.045, -.030, -.07), (.026, .022, .05)) * .75 + G((0, -.034, -.11), (.014, .014, .02)) * .8 + G((.08, 0, .01), (.02, .04, .03)) * .7, 0, 1); r = r + (H8('#C9654F') - r) * (al * .42)[:, None]
    m2 = m - np.stack([0 * x, 5.5 * x * x, 6 * x * x], 1); du = (np.minimum(elips(m2, v(.0070, -.0605, -.0882), (.0185, .0046, .0075)), elips(m2, v(0, -.0685, -.0868), (.0195, .0054, .0078))) < .0010); r = r + (H8('#B0645A') - r) * (komsu_ort(V, Q, du[:, None], 4)[:, 0] * .5)[:, None]
    ks = np.exp(-(np.abs(m[:, 1] - (.0205 + .005 * np.clip((x - .015) / .02, 0, 1) - .10 * np.clip(x - .036, 0, 1))) / (.0040 if km else .0027)) ** 4) * yumusak(.011, .016, x) * yumusak(.054, .045, x) * (l[:, 2] < -.04); kn = .75 + .25 * gur(l[:, 0] / .0016 + l[:, 1] / .003, l[:, 1] / .006, 0, 82); r = r + (H8(s.c['sac']) - r) * (ks * kn * .9)[:, None]; yer += ks * .0012 * kn
    go = np.linalg.norm(m - GOZ, axis=1); r *= (1 - .25 * np.exp(-((go - .0145) / .004) ** 2) * (l[:, 2] < -.05))[:, None]; kp = (np.abs(go - .0146) < .0022) & (l[:, 2] < -.07) & (m[:, 1] > .002); r[kp] *= .55
    if km: sk = yumusak(-.045, -.06, m[:, 1]) * (l[:, 2] < .0) * (m[:, 1] > -.118); r = r + (H8('#8A7A6E') - r) * (sk * .4 * (.7 + .5 * gur(V[:, 0] * 900, V[:, 1] * 900, V[:, 2] * 900, 83)))[:, None]
    r *= (1 + .05 * g3(V, 70, 84) + .04 * g3(V, 14, 85))[:, None]; V = V + N * yer[:, None].astype(F); uv, per = silindir_uv(l * s.hb, v(0, 0, 0), v(0, 1, 0), v(0, 0, -1), .08)
    gz = l[:, 1] > (.075 if km else .062); 
    if s.ad == 'deniz': gz |= (l[:, 1] > -.022) & (l[:, 1] < .05) & (np.abs(np.arctan2(l[:, 0], -l[:, 2])) < .85) & (np.hypot(l[:, 0], l[:, 2] + .012) < .085); gz |= (l[:, 1] < -.075) & (l[:, 2] > -.06)
    gz |= l[:, 1] < -.13; gz |= go < .0124
    def w(p, W): W.bas(p)
    return dict(ad='ten', V=V, Q=Q, renk=r, uv=uv, per=np.full(len(V), per * s.hb), w=w, mal=(.52, .15, 4), kar=.0, titre=np.zeros(len(V)), gizli=gz, onem=1.35)
def gozler(s):
    L = []
    for sg in (-1, 1):
        c = s.BC + GOZ * v(sg, 1, 1) * s.hb; V, Q = ag(lambda p: kure(p, c, .0128 * s.hb), c - .018, c + .018, .0011); l = (V - c) / s.hb; b = np.arccos(np.clip(birim(l - v(0, -.0004, 0)) @ birim(v(0, -.02, -1)), -1, 1)); r = np.repeat(v(.86, .83, .80)[None], len(V), 0)
        i = b < .52; r[i] = H8('#5A3A20') * (1.0 + .5 * yumusak(.2, .5, b[i]) + .25 * gur(np.arctan2(l[i][:, 0], l[i][:, 1]) * 9, 0, 0, 91))[:, None]; r[(b > .47) & (b < .55)] *= .45; r[b < .22] = .02; pr = np.linalg.norm(birim(l) - birim(v(.25, .33, -1)), axis=1) < .11; r[pr] = .95; L.append((V, Q, r))
    V, Q = birlestir([(a, b) for a, b, _ in L])
    def w(p, W): W.bas(p)
    return dict(ad='goz', V=V, Q=Q, renk=np.concatenate([a[2] for a in L]), uv=V[:, :2], per=np.full(len(V), 99.), w=w, mal=(.12, 0, 4), kar=0, titre=np.zeros(len(V)), gizli=(V - s.BC)[:, 2] > -.066 * s.hb, onem=2.5)
def kapaklar(s):
    """Göz kapağı: 'kapak' kemiğiyle X ekseninde döner; bağlama pozunda kapalıdır"""
    a, b = np.linspace(-1.35, 1.35, 15), np.linspace(-.30, 1.75, 13); L = []
    for sg in (-1, 1):
        c = s.BC + GOZ * v(sg, 1, 1) * s.hb; A, B_ = np.meshgrid(a, b, indexing='ij'); V = np.stack([np.sin(A), np.cos(A) * np.sin(B_), -np.cos(A) * np.cos(B_)], -1).reshape(-1, 3).astype(F) * .01315 * s.hb + c
        i = (np.arange(14)[:, None] * 13 + np.arange(12)[None]).reshape(-1); Q = np.stack([i, i + 1, i + 14, i + 13], 1); kr = np.exp(-((B_.reshape(-1) + .30) / .12) ** 2)[:, None]; L.append((V, Q, renk_yay(len(V), s.c['ten']) * .84 * (1 - .75 * kr)))
    V, Q = birlestir([(x[0], x[1]) for x in L]); n = normaller(V, Q); k = len(L[0][0]); Q = Q if float(n[k // 2] @ (V[k // 2] - s.BC - GOZ * v(-1, 1, 1) * s.hb)) > 0 else Q[:, ::-1]
    def w(p, W): W.ekle('kapak', np.ones(len(p), F))
    return dict(ad='kapak', V=V, Q=Q, renk=np.concatenate([x[2] for x in L]), uv=V[:, :2], per=np.full(len(V), 99.), w=w, mal=(.5, .1, 4), kar=0, titre=np.zeros(len(V)), gizli=np.zeros(len(V), bool), onem=1.2, butce=2 * len(Q))
def sac(s):
    ec, km = s.ad == 'ece', s.ad == 'kemal'; P = []
    def kabuk(l):
        d = elips(l, v(0, .020, .014), (.0815, .096, .102)); alt = -.066 + .35 * np.clip(-l[:, 2], 0, .1) + (0 if not km else .006); d = smax(d, alt - l[:, 1], .01); sk = (-.030 if not ec else -.048) + .12 * np.clip(l[:, 1], -.05, .05); d = smax(d, sk - l[:, 2], .008); kul = elips(np.stack([np.abs(l[:, 0]), l[:, 1], l[:, 2]], 1), v(.080, -.012, .010), (.02, .028, .021)); return smax(d, -kul, .006) if not ec else d
    if ec:
        def orgu(p):
            a = s.P['sac1'] + v(0, .02, -.005); t = np.clip((a[1] - p[:, 1]) / .27, 0, 1); cx, cz = 0 * t, a[2] + .075 * yumusak(0, .45, t) + .005; d = 9.
            for k in range(3):
                f = t * 13 + k * 2 * math.pi / 3; o = np.stack([cx + .0135 * np.sin(f), a[1] - t * .27, cz + .008 * np.sin(2 * f)], 1); d = np.minimum(d, np.linalg.norm(p - o, axis=1) - (.0135 - .004 * t))
            return smax(d * .7, a[1] - .285 - p[:, 1], .01)
    def sdf(p):
        d = kabuk(bas_l(s, p)) * s.hb; return smin(d, orgu(p), .012) if ec else d
    lo = s.BC + v(-.1, -.12, -.12) * s.hb; hi = s.BC + v(.1, .14, .13) * s.hb
    if ec: lo[1] = 1.22; hi[2] = .24
    V, Q = ag(sdf, lo, hi, .0022); N = normaller(V, Q); l = bas_l(s, V); a = np.arctan2(l[:, 0], -l[:, 2]); t = 1 - np.abs(gur(a * 22, l[:, 1] * 14, 0, 101)); t2 = 1 - np.abs(gur(a * 60 + l[:, 1] * 30, l[:, 1] * 20, 0, 102)); V2 = V + N * (.0045 * t ** 2 + .0016 * t2 - .004)[:, None].astype(F)
    r = renk_yay(len(V), s.c['sac']) * (.62 + .5 * t2 + .25 * t)[:, None]; L = [(V2, Q, r)]
    if km:
        def biyik(p):
            l = bas_l(s, p); x = np.abs(l[:, 0]); m = np.stack([x, l[:, 1], l[:, 2]], 1); return smin(konik(m, v(.003, -.050, -.101), v(.024, -.058, -.090), .0078, .0066), konik(m, v(.024, -.058, -.090), v(.035, -.068, -.080), .0062, .003), .004) * s.hb
        c = s.BC + v(0, -.055, -.09); Vb, Qb = ag(biyik, c - v(.05, .03, .03), c + v(.05, .03, .03), .0012); Nb = normaller(Vb, Qb); lb = bas_l(s, Vb); tb = 1 - np.abs(gur(lb[:, 0] * 260, lb[:, 1] * 40 + np.abs(lb[:, 0]) * 40, 0, 103)); L.append((Vb + Nb * (.0022 * tb ** 2 - .0008)[:, None].astype(F), Qb, renk_yay(len(Vb), '#6A625B') * (.55 + .6 * tb)[:, None]))
    V, Q = birlestir([(a, b) for a, b, _ in L]); uv, per = silindir_uv(V - s.BC, v(0, 0, 0), v(0, 1, 0), v(0, 0, -1), .09)
    def w(p, W): W.bas(p, sac=ec)
    l = bas_l(s, V); return dict(ad='sac', V=V, Q=Q, renk=np.concatenate([a[2] for a in L]), uv=uv, per=np.full(len(V), per), w=w, mal=(.55, .3, 4), kar=.15, titre=np.zeros(len(V)), gizli=(elips(l, v(0, .02, .014), (.0755, .09, .096)) < 0) | (l[:, 1] > .06), onem=.7)
def bere_d(l, dis=0): return elips(l, v(0, .040, .013), (.0875 + dis, .103 + dis, .1065 + dis))
def bere_cizgi(l): return -.018 - .55 * l[:, 2]
def bere(s):
    if s.ad == 'kemal': return kasket(s)
    def sdf(p):
        l = bas_l(s, p); c = l[:, 1] - bere_cizgi(l); tepe = elips(l, v(0, .085, .022), (.066, .072, .076)); d = smin(bere_d(l), tepe, .03); kv = np.exp(-((c - .052) / .006) ** 2) * .002; kat = np.where(c < .054, .0062, 0) * yumusak(.056, .050, c); d = d - kat + kv * 0
        return smax(d * .95, -c, .006) * s.hb
    C = s.BC; V, Q = ag(sdf, C + v(-.115, -.10, -.125) * s.hb, C + v(.115, .185, .14) * s.hb, .0017 if s.ad == 'deniz' else .0028); N = normaller(V, Q); l = bas_l(s, V); c = l[:, 1] - bere_cizgi(l); a = np.arctan2(l[:, 0], -(l[:, 2] - .013)); kv = yumusak(.056, .050, c); n = 44
    fit = np.abs(np.sin(a * n / 2 * (1 + .0))); kon = np.clip(1.15 - np.clip((l[:, 1] - .06) / .085, 0, 1), .15, 1); ilmek = np.abs(np.sin(c / .0062 * math.pi + np.where(np.sin(a * n) > 0, .9, -.9))); yer = (.0036 * fit ** .8 * np.where(kv > .5, 1, .75 * kon) - .0015) + .0009 * ilmek * fit + .002 * g3(V, 22, 111) - .003 * np.exp(-((c - .0555) / .0028) ** 2)
    V2 = V + N * yer[:, None].astype(F) * s.hb; r = renk_yay(len(V), s.c['bere']) * (.62 + .42 * fit + .12 * ilmek * fit + .10 * g3(V, 30, 112) + .10 * g3(V, 120, 113))[:, None]
    if s.ad == 'ece': sr = np.exp(-((c - .085) / .009) ** 6); r = r + (H8('#C2563F') * (.62 + .42 * fit)[:, None] - r) * sr[:, None]
    r *= (1 - .45 * np.exp(-((c - .0565) / .003) ** 2))[:, None]; L = [(V2, Q, r)]
    # Ponpon: yumuşak çekirdek + tel tel iplik
    pc = s.BC + v(0, .176, .028) * s.hb; R = .036 * s.hb; Vp, Qp = ag(lambda p: kure(p, pc, R), pc - R * 1.4, pc + R * 1.4, .0028); Np = normaller(Vp, Qp); t = gur(Vp[:, 0] / .006, Vp[:, 1] / .006, Vp[:, 2] / .006, 114); t2 = gur(Vp[:, 0] / .013, Vp[:, 1] / .013, Vp[:, 2] / .013, 115); L.append((Vp + Np * (.0045 * t + .004 * t2)[:, None].astype(F), Qp, renk_yay(len(Vp), s.c['bere'] if s.ad == 'deniz' else '#C2563F') * (.85 + .45 * t + .2 * t2)[:, None]))
    V, Q = birlestir([(a, b) for a, b, _ in L]); uv, per = silindir_uv(V - s.BC, v(0, 0, 0), v(0, 1, 0), v(0, 0, -1), .095); nb = len(L[0][0]); ll = bas_l(s, V)
    def w(p, W): W.bas(p, ponpon=(pc, R))
    gz = bere_d(ll) < -.008; gz[nb:] = False
    return dict(ad='bere', V=V, Q=Q, renk=np.concatenate([a[2] for a in L]), uv=uv, per=np.full(len(V), per), w=w, mal=(.95, .8, 1), kar=1, titre=np.zeros(len(V)), gizli=gz, onem=1.15, tel=(pc, R))
def kasket(s):
    def sdf(p):
        l = bas_l(s, p); y0 = .040 - .10 * l[:, 2]; g = elips(l, v(0, .060, .004), (.0915, .052, .117)); g = smin(g, elips(l, v(0, .082, -.035), (.075, .026, .075)), .025); g = smax(g, y0 - .012 - l[:, 1], .006)
        q = l - v(0, .042, -.088); eg = q[:, 1] + .28 * np.clip(-q[:, 2], 0, 1) + 3.4 * q[:, 0] ** 2; si = np.maximum(np.abs(eg) - .0032, np.sqrt((q[:, 0] / .066) ** 2 + (np.minimum(q[:, 2], 0) / .058) ** 2) * .055 - .055); si = np.maximum(si, q[:, 2] - .03); return np.minimum(g, si * .75) * s.hb
    C = s.BC; V, Q = ag(sdf, C + v(-.11, .0, -.165) * s.hb, C + v(.11, .13, .14) * s.hb, .0022); N = normaller(V, Q); l = bas_l(s, V); k = 1 - np.abs(gur(l[:, 0] / .05, l[:, 2] / .035, l[:, 1] / .05, 121)); V2 = V + N * (.004 * k ** 3 * yumusak(.05, .07, l[:, 1]) + .001 * g3(V, 60, 122))[:, None].astype(F)
    ba = np.sin(l[:, 0] / .0055 * math.pi + l[:, 2] / .0055 * math.pi) * np.sign(np.sin(l[:, 2] / .017 * math.pi)); r = renk_yay(len(V), s.c['bere']) * (1 + .16 * ba + .15 * g3(V, 100, 123) + .1 * g3(V, 20, 124))[:, None]; dk = np.abs(l[:, 0]) < .0016; r[dk & (l[:, 2] > -.08)] *= .6
    def w(p, W): W.bas(p)
    return dict(ad='bere', V=V2, Q=Q, renk=r, uv=l[:, [0, 2]] + l[:, [1, 1]] * .5, per=np.full(len(V), 99.), w=w, mal=(.95, .6, 3), kar=1, titre=np.zeros(len(V)), gizli=np.zeros(len(V), bool), onem=1.1)
def gozluk(s):
    def silin(l): z = l[:, 2] + .010; f = np.arctan2(l[:, 0], -z); r = np.sqrt((l[:, 0] * .97) ** 2 + z * z); return f, r
    cent = lambda f: .012 * np.exp(-(f / .17) ** 2)
    def cerceve(l, a=1.02, b=.0355, r0=.0905, kal=.0125):
        f, r = silin(l); y = l[:, 1] - .002; h = b - .5 * cent(f); yy = y - .5 * cent(f); q = np.stack([f * .094, yy, r - r0], 1); return kutu_h(q, a * .094, h, kal, .011) * .9
    def kutu_h(q, a, h, k, r): d = np.stack([np.abs(q[:, 0]) - a + r, np.abs(q[:, 1]) - h + r, np.abs(q[:, 2]) - k + r * .5], 1); return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - r * np.where(d[:, 2] > np.maximum(d[:, 0], d[:, 1]), .5, 1)
    def ic(l): return cerceve(l, .93, .0275, .106, .010)
    def kayis(l):
        z = l[:, 2]; y0 = .003 + .06 * z; c = l[:, 1] - bere_cizgi(l); d = bere_d(l) - .0095 * yumusak(.058, .046, c) - .0015; k = smax(np.abs(d) - .0026, np.abs(l[:, 1] - y0) - .0165, .002); return smax(k, -.052 - z, .003)
    def sdf(p): l = bas_l(s, p); return np.minimum(smax(cerceve(l), -ic(l), .003), kayis(l)) * s.hb
    C = s.BC; V, Q = ag(sdf, C + v(-.115, -.05, -.125), C + v(.115, .055, .14), .0018); l = bas_l(s, V); ks = kayis(l) < smax(cerceve(l), -ic(l), .003); f, r_ = silin(l); r = renk_yay(len(V), '#3A2A20') * (1 + .15 * g3(V, 40, 131))[:, None]; y0 = .003 + .06 * l[:, 2]; ser = np.abs(l[:, 1] - y0); r[ks] = (H8('#3C3A3A') * (1 + .12 * np.sin(l[:, 1] / .0011) + .1 * g3(V, 60, 132))[:, None])[ks]; m = ks & (np.abs(ser - .0085) < .0025); r[m] = H8('#C8B48A') * .9
    tok = ks & (np.abs(l[:, 0] - .030) < .012) & (l[:, 2] > 0); r[tok] = H8('#8E8778'); kn = np.exp(-((r_ - .1025) / .002) ** 2) * ~ks; r = r * (1 + .5 * kn[:, None]); uv, per = silindir_uv(V - s.BC, v(0, 0, 0), v(0, 1, 0), v(0, 0, -1), .1)
    def w(p, W): W.bas(p)
    cer = dict(ad='gozluk', V=V, Q=Q, renk=r, uv=uv, per=np.full(len(V), per), w=w, mal=(.6, .1, 2), kar=.4, titre=np.zeros(len(V)), gizli=(~ks) & (r_ < .080), onem=1.1)
    def cam(p):
        l = bas_l(s, p); f, r = silin(l); return cerceve(l, .945, .0288, .0972 + .003 * np.clip(1 - (f / 1.0) ** 2, 0, 1), .0035)
    Vc, Qc = ag(cam, C + v(-.115, -.05, -.125), C + v(.115, .055, .05), .0022); l = bas_l(s, Vc); f, r_ = silin(l); g = np.clip((l[:, 1] + .03) / .06, 0, 1)[:, None]; rc = H8('#8A3A12') * (1 - g) + H8('#3A1C22') * g
    c2 = dict(ad='cam', V=Vc, Q=Qc, renk=rc, uv=Vc[:, :2], per=np.full(len(Vc), 99.), w=w, mal=(.08, 0, 4), kar=.0, titre=np.zeros(len(Vc)), gizli=r_ < .097, onem=.6, cam=1)
    return [cer, c2]
def canta(s):
    z0 = .012 + .146 + .012; M = v(0, 1.205, z0 + .062)
    def govd(p):
        q = p - M; e = .012 * (1 - (q[:, 1] / .15) ** 2); sar = yumusak(.1, -.16, q[:, 1]) * .012; l = np.stack([q[:, 0], q[:, 1], q[:, 2] - sar * .4], 1); return kutu(l, v(0, 0, 0), (.112, .146, .046), .042) - e - sar * .5
    def kapak(p): q = p - M; d = govd(p) - .0085; return smax(smax(d, -.022 + .03 * np.clip(np.abs(q[:, 0]) / .118, 0, 1.2) ** 6 - q[:, 1], .004), -.030 - q[:, 2], .004)
    def kem(p): q = p - M; d = np.where(q[:, 1] > -.022, govd(p) - .0165, govd(p) - .0095); return smax(smax(d, np.abs(np.abs(q[:, 0]) - .062) - .0115, .002), np.maximum(-.105 - q[:, 1], .0 - q[:, 2] + 0 * q[:, 0]), .003)
    def toka(p): q = p - M; k = np.stack([np.abs(q[:, 0]) - .062, q[:, 1] + .058, govd(p) - .015], 1); a = np.maximum(np.abs(np.maximum(np.abs(k[:, 0]) - .016, np.abs(k[:, 1]) - .013)) - .0028, np.abs(k[:, 2]) - .003); return a
    def cep(p): q = p - M; return kutu(q, v(0, -.080, .058), (.068, .046, .02), .016)
    def sap(p): q = p - M; t = np.abs(np.hypot(q[:, 0], (q[:, 1] - 0.156) * 1.3) - .032); return np.maximum(np.hypot(t, q[:, 2] + .03) - .0065, 0.148 - q[:, 1])
    L = [govd, kapak, kem, toka, sap]
    def sdf(p): return np.minimum.reduce([smin(govd(p), cep(p), .008), kapak(p), kem(p), toka(p), sap(p)])
    V, Q = ag(sdf, M - v(.17, .21, .10), M + v(.17, .24, .12), .0024); N = normaller(V, Q); D = np.stack([smin(govd(V), cep(V), .008), kapak(V), kem(V), toka(V), sap(V)], 1); k = D.argmin(1); q = V - M; bez = k < 2
    kt = 1 - np.abs(gur(q[:, 0] / .05 + q[:, 1] / .09, q[:, 1] / .035, q[:, 2] / .06, 141)); k2 = 1 - np.abs(gur(q[:, 0] / .022, q[:, 1] / .05, q[:, 2] / .03, 142)); ken = np.exp(-((np.abs(q[:, 0]) - .113) / .003) ** 2) * (k == 0) + np.exp(-(D[:, 1] * 0 + (q[:, 1] + .013)) ** 2 / .003 ** 2) * (k == 1)
    V2 = V + N * (bez * (.006 * kt ** 3 + .0025 * k2 ** 3 + .003 * g3(V, 16, 143) - .002) - .0015 * ken)[:, None].astype(F); r = np.where((k < 2)[:, None], H8('#857448'), np.where((k == 3)[:, None], H8('#A08C62'), H8('#5E3A20')))
    r = r * (1 + .12 * g3(V, 9, 144, 3) + .08 * g3(V, 70, 145) - .25 * ken + .14 * kt ** 4 * bez)[:, None]; as_ = yumusak(.25, .7, g3(V, 13, 146, 3)) * yumusak(.0, -.17, q[:, 1]) * bez; r = r * (1 - .3 * as_)[:, None]; r = np.where((k == 1)[:, None], r * .93, r)
    # Eski yama
    ym = np.maximum(np.abs(q[:, 0] - .045 + q[:, 1] * .1), np.abs(q[:, 1] + .09)) - .024; m = (ym < 0) & (k == 0) & (q[:, 2] > .05); r[m] = r[m] * v(.55, .62, .95); m = (np.abs(ym) < .0018) & (k == 0) & (q[:, 2] > .05); r[m] = H8('#CDBB92')
    def w(p, W): W.canta(p)
    return dict(ad='canta', V=V2, Q=Q, renk=r, uv=np.stack([q[:, 0] + q[:, 2] * .7, q[:, 1] + q[:, 2] * .3], 1), per=np.full(len(V), 99.), w=w, mal=(.92, .35, 3), kar=.9, titre=np.zeros(len(V)), gizli=(govd(V) < -.01) | ((k != 1) & (D[:, 1] < -.001) | (q[:, 2] < -.075)), onem=.95)
def atki(s):
    B_ = s.BC; ece = s.ad != 'deniz'
    def sdf(p):
        q = p - v(0, 1.538 if not ece else 1.525, .0); a = np.arctan2(q[:, 0], -q[:, 2]); R = np.hypot(q[:, 0], q[:, 2] + .004); r0 = .066 + .008 * np.cos(a); d = 9.
        for k, (yy, rr, tt, dr) in enumerate(((-.012, .021, .16, .004), (.012, .0205, -.2, .002), (.031, .0175, .1, -.004)) if not ece else ((-.008, .022, .14, .003), (.014, .019, -.16, .0))): d = smin(d, np.hypot(R - r0 - dr, (q[:, 1] - yy - .006 * np.sin(a + tt * 9) + .010 * np.cos(a)) * .9) - rr, .006)
        return d
    V, Q = ag(sdf, (-.13, 1.45, -.135), (.13, 1.64, .125), .0025 if s.ad == 'deniz' else .0035); N = normaller(V, Q); a = np.arctan2(V[:, 0], -V[:, 2]); t = np.sin(a * 46 + V[:, 1] * 260); kt = 1 - np.abs(gur(a * 3.5, V[:, 1] / .016 + a * 1.5, 0, 151)); V2 = V + N * (.0013 * t + .005 * kt ** 3 - .002)[:, None].astype(F); r = renk_yay(len(V), s.c['atki']) * (.86 + .17 * t + .14 * g3(V, 60, 152) - .15 * (1 - kt))[:, None]
    uv, per = silindir_uv(V, v(0, 0, 0), v(0, 1, 0), v(0, 0, -1), .075)
    def w(p, W): W.atki(p)
    return dict(ad='atki', V=V2, Q=Q, renk=r, uv=uv, per=np.full(len(V), per), w=w, mal=(.95, .8, 1), kar=.5, titre=np.zeros(len(V)), gizli=np.hypot(V[:, 0], V[:, 2]) < .050, onem=.8)

# ------------------------------------------------------------------ ağırlıklar
class Agirlik:
    def __init__(s, k, n): s.k = k; s.ad = list(k.K); s.i = {a: j for j, a in enumerate(s.ad)}; s.W = np.zeros((n, len(s.ad)), F)
    def ekle(s, ad, w): s.W[:, s.i[ad]] += w
    def karis(s, w): s.W *= (1 - w)[:, None]
    def omurga(s, y, L):
        for j, (yy, ad) in enumerate(L):
            a = np.ones(len(y), F)
            if j > 0: a = a * yumusak(L[j - 1][0], yy, y)
            if j < len(L) - 1: a = a * (1 - yumusak(yy, L[j + 1][0], y))
            s.ekle(ad, a)
    def govde(s, p):
        s.omurga(p[:, 1], [(.97, 'kalca'), (1.07, 'bel'), (1.18, 'sirt'), (1.30, 'gogus'), (1.60, 'boyun')])
        x = np.abs(p[:, 0]); k = yumusak(.05, .15, x) * yumusak(1.27, 1.38, p[:, 1]) * .65
        for t, m in (('L', p[:, 0] < 0), ('R', p[:, 0] > 0)): a = k * m; s.karis(a); s.ekle('kopru' + t, a)
    def kol(s, p, t, m):
        q, L1, L = s.k.kol_s(p, t); a = m * yumusak(-.06, .03, q); s.karis(a); f = yumusak(-.02, .085, q); s.ekle('omuzY' + t, a * (1 - f)); a = a * f
        d1, d2 = yumusak(L1 - .055, L1 - .005, q), yumusak(L1 + .005, L1 + .055, q); b = yumusak(.05, .2, q); s.ekle('ustkol' + t, a * (1 - d1) * (1 - b)); s.ekle('ustkolB' + t, a * (1 - d1) * b); s.ekle('dirsekY' + t, a * d1 * (1 - d2)); b = yumusak(L1 + .05, L - .06, q); s.ekle('onkol' + t, a * d2 * (1 - b)); s.ekle('onkolB' + t, a * d2 * b)
    def etek(s, p):
        a = yumusak(1.03, .90, p[:, 1]) * .85; kolda = np.minimum(s.k.kol(p, 'L'), s.k.kol(p, 'R')) < s.k.govde(p); a = a * ~kolda; s.karis(a); T = {}; top = 1e-9
        for ad, (x, z) in dict(etekOnL=(-.11, -.12), etekOnR=(.11, -.12), etekYanL=(-.18, .01), etekYanR=(.18, .01), etekArkaL=(-.10, .13), etekArkaR=(.10, .13)).items(): d = (p[:, 0] - x) ** 2 + (p[:, 2] - z) ** 2; T[ad] = 1 / (d + .0025) ** 1.5; top = top + T[ad]
        for ad in T: s.ekle(ad, a * T[ad] / top)
    def kalca_bacak(s, p):
        s.omurga(p[:, 1], [(.97, 'kalca'), (1.08, 'bel')])
        for t, sg in (('L', -1), ('R', 1)):
            q, L1, L = s.k.bacak_s(p, t); o, u = s.k.P['uyluk' + t], birim(s.k.P['baldir' + t] - s.k.P['uyluk' + t]); yan = yumusak(-.016, .016, p[:, 0] * sg); a = yan * yumusak(-.07, .05, q); s.karis(a); f = yumusak(-.01, .13, q); s.ekle('kalcaY' + t, a * (1 - f)); a = a * f
            d1, d2 = yumusak(L1 - .07, L1 - .005, q), yumusak(L1 + .005, L1 + .07, q); b = yumusak(L - .03, L + .03, q) * .5; s.ekle('uyluk' + t, a * (1 - d1)); s.ekle('dizY' + t, a * d1 * (1 - d2)); s.ekle('baldir' + t, a * d2 * (1 - b)); s.ekle('ayak' + t, a * d2 * b)
    def ayak(s, p):
        for t, m in (('L', p[:, 0] < 0), ('R', p[:, 0] > 0)):
            a = s.k.P['ayak' + t]; u = -(p - a) @ s.k.E['q' + t]; f = (p - a) @ s.k.E['f' + t]; b = yumusak(.0, .10, u) * .85; pr = yumusak(.095, .135, f); s.ekle('baldir' + t, m * b); s.ekle('ayak' + t, m * (1 - b) * (1 - pr)); s.ekle('parmak' + t, m * (1 - b) * pr)
    def el(s, p, zin):
        for i, t in enumerate('LR'):
            e = s.k.P['el' + t]; w_ = s.k.E['w' + t]; m = (p[:, 0] < 0) == (i == 0); q = (p - e) @ w_; b = yumusak(-.035, .02, q); s.ekle('onkolB' + t, m * (1 - b)); top = np.zeros(len(p)); W = {}; D = np.stack([np.minimum.reduce([konik(p, j[k], j[k + 1], r, r) for k in range(3)]) for ad, j, r in zin[i]], 1); en = D.argmin(1)
            for f, (ad, j, r) in enumerate(zin[i]):
                yk = np.exp(-np.clip(D[:, f] - D.min(1), 0, 1) / .0022); u1 = birim(j[1] - j[0]); s1 = (p - j[0]) @ u1; s2 = (p - j[1]) @ birim(j[2] - j[1]); s3 = (p - j[2]) @ birim(j[3] - j[2]); a = yk * yumusak(-.012 if ad != 'b' else -.02, .012, s1) * yumusak(.02, .004, D[:, f]); a2, a3 = yumusak(-.007, .007, s2), yumusak(-.006, .006, s3); W[ad + '1'] = a * (1 - a2); W[ad + '2'] = a * a2 * (1 - a3); W[ad + '3'] = a * a2 * a3; top += a
            bol = np.maximum(top, 1)
            for ad, a in W.items(): s.ekle(ad + t, m * b * a / bol)
            s.ekle('el' + t, m * b * (1 - np.minimum(top, 1)))
    def bas(s, p, ponpon=None, sac=False):
        b = yumusak(1.44, 1.55, p[:, 1]); s.ekle('boyun', 1 - b); s.ekle('bas', b)
        if ponpon is not None: a = (np.linalg.norm(p - ponpon[0], axis=1) < ponpon[1] * 1.5).astype(F); s.karis(a); s.ekle('ponpon', a)
        if sac: a = yumusak(1.545, 1.51, p[:, 1]) * yumusak(.07, .09, p[:, 2]); s.karis(a); b = yumusak(1.46, 1.40, p[:, 1]); s.ekle('sac1', a * (1 - b)); s.ekle('sac2', a * b)
    def atki(s, p): b = yumusak(1.505, 1.60, p[:, 1]); f = yumusak(.0, -.08, p[:, 2]); b = np.clip(b * .6 + b * f * .4, 0, 1); s.ekle('gogus', (1 - b) * .5); s.ekle('boyun', (1 - b) * .5); s.ekle('bas', b)
    def canta(s, p): b = yumusak(1.33, 1.13, p[:, 1]) * .8; s.ekle('canta', 1 - b); s.ekle('cantaAlt', b)
    def bitir(s, V, T, tur=4):
        W = s.W / np.maximum(s.W.sum(1, keepdims=True), 1e-6); W = komsu_ort(V, T, W, tur, .5); j = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, j, 1); w /= w.sum(1, keepdims=True); j[w < 1e-4] = 0; w[w < 1e-4] = 0; return j, w / w.sum(1, keepdims=True)

# ------------------------------------------------------------------ birleştirme
def yap(ad, hizli):
    temizle(); k = Kisi(ad); c = k.c; U = c['ucgen']; yaz('---', ad, len(k.K), 'kemik'); P = [mont(k), pantolon(k), botlar(k), eller(k), ten(k), sac(k), bere(k), atki(k)]
    if ad == 'deniz': P += [bantlar(k), canta(k)] + gozluk(k)
    else: P += [gozler(k), kapaklar(k)]
    for q in P:
        S = k.S; q['hV'] = q['V'] * S; m = ~q['gizli'][q['Q']].all(1); q['Q'] = q['Q'][m]; ku = np.unique(q['Q']); es = np.zeros(len(q['V']), np.int64); es[ku] = np.arange(len(ku)); q['Q'] = es[q['Q']]
        for a in ('hV', 'V', 'renk', 'uv', 'per', 'titre'): q[a] = np.asarray(q[a])[ku]
        q['yo'] = nesne('y_' + q['ad'], q['hV'], q['Q'], np.clip(q['renk'], .012, .98)); V, T = sadelestir(q['yo'], q.get('butce', U.get(q['ad'], 800))); V, T = (V, T) if q['ad'] in ('kapak', 'goz') else kirinti_at(V, T, .03); q['lV'], q['T'] = V, T; yaz(q['ad'], 'yüksek', len(q['hV']), 'alçak üçgen', len(T))
        # yüksek ağdan en yakın tepe verileri
        from mathutils.kdtree import KDTree
        kd = KDTree(len(q['hV'])); [kd.insert(x, i) for i, x in enumerate(q['hV'].tolist())]; kd.balance(); q['yk'] = np.array([kd.find(x)[1] for x in V.tolist()])
        W = Agirlik(k, len(V)); q['w'](V / S, W); q['j'], q['wg'] = W.bitir(V, T, 2 if q['ad'] in ('el', 'canta', 'ten', 'goz', 'kapak') else 5)
    V = np.concatenate([q['lV'] for q in P]); n0 = np.cumsum([0] + [len(q['lV']) for q in P]); T = np.concatenate([q['T'] + n0[i] for i, q in enumerate(P)]); on = np.concatenate([np.full(len(q['T']), q['onem']) for q in P])
    uv = uv_ac(V, T, on); yaz('uv tamam, doluluk %.2f' % (np.abs(np.cross(uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0])).sum() / 2)); f = 0; cift = []
    for q in P: q['luv'] = uv[f:f + len(q['T'])]; f += len(q['T']); q['lo'] = alcak('a_' + q['ad'], q['lV'], q['T'], q['luv']); cift.append((q['yo'], q['lo'], .009 if q['ad'] in ('mont', 'pan', 'canta') else .005))
    boy = c['boy'] // (2 if hizli else 1); ir, inr = pisir(cift, boy); yaz('pişirme tamam'); g = Glb(); dk = g.doku(kaydet(ir, ad + 'r', 82)); dn = g.doku(kaydet(inr, ad + 'n', 84)); mal = g.malzeme(ad, dk, dn)
    N = normaller(V, T); ao = ao_hesapla(V, N, np.concatenate([q['T'] + n0[i] for i, q in enumerate(P) if q['ad'] != 'kapak']), 16 if hizli else 40); yaz('ao tamam'); sut = {x: [] for x in ('P', 'N', 'T', 'u0', 'u1', 'm1', 'm2', 'j', 'w')}
    for i, q in enumerate(P):
        T_ = q['T']; ix = T_.reshape(-1); Nl, Tl = teget(q['lo']); u1 = q['uv'][q['yk']][T_]; pr = q['per'][q['yk']][T_]; u1[..., 0] -= np.round((u1[..., 0] - u1[:, :1, 0]) / pr) * pr; pu, sh, det = q['mal']; n = len(ix); a = ao[n0[i]:n0[i + 1]][ix]; tt = np.clip(q['titre'][q['yk']][ix], 0, 1)
        sut['P'].append(q['lV'][ix]); sut['N'].append(Nl); sut['T'].append(Tl); sut['u0'].append(q['luv'].reshape(-1, 2)); sut['u1'].append(u1.reshape(-1, 2)); sut['m1'].append(np.stack([np.full(n, pu * 255), np.full(n, sh * 255), np.full(n, det), np.full(n, q.get('cam', 0) * 255)], 1).round()); sut['m2'].append(np.stack([a * 255, np.full(n, q['kar'] * 255), tt * 255, np.full(n, 0)], 1).round()); sut['j'].append(q['j'][ix]); sut['w'].append(q['wg'][ix])
    if any('tel' in q for q in P):  # ponpon iplikleri
        q = next(q for q in P if 'tel' in q); pc, R = q['tel'][0] * k.S, q['tel'][1] * k.S; r = np.random.default_rng(7); n = 900 if ad == 'deniz' else 260; d = birim(r.normal(size=(n, 3)).astype(F)); y = birim(np.cross(d, r.normal(size=(n, 3)))).astype(F); a = pc + d * R * .75; L = R * r.uniform(1.06, 1.27, (n, 1)); uc = pc + birim(d + r.normal(size=(n, 3)) * .16) * L; tri = np.stack([a - y * .0022, a + y * .0022, uc], 1).reshape(-1, 3).astype(F); m = len(tri)
        im = np.array(ir.pixels[:]).reshape(boy, boy, 4); no = np.repeat(d, 3, 0); kp = np.linalg.norm(q['lV'] - pc, axis=1) < R; tm = np.where(kp[q['T']].all(1))[0]; u0 = np.repeat(q['luv'][r.choice(tm, n)].mean(1), 3, 0); pj = np.zeros((m, 4)); pj[:, 0] = list(k.K).index('ponpon'); pw = np.zeros((m, 4), F); pw[:, 0] = 1
        for a_, x in (('P', tri), ('N', no), ('T', np.concatenate([np.repeat(y, 3, 0), np.ones((m, 1))], 1)), ('u0', u0), ('u1', np.zeros((m, 2))), ('m1', np.tile([240, 204, 4, 0], (m, 1))), ('m2', np.tile([[150, 200, 0, 0], [150, 200, 0, 0], [255, 200, 0, 0]], (n, 1))), ('j', pj), ('w', pw)): sut[a_].append(x)
    C = {a: np.concatenate(x) for a, x in sut.items()}; me = ag_ekle(g, ad, mal, C['P'], C['N'], C['T'], C['u0'], C['u1'], {'_MAL': C['m1'], '_MAL2': C['m2']}, C['j'], C['w'])
    dug = {}; ib = []
    for a, (ana, p) in k.K.items(): t = p if ana is None else p - k.K[ana][1]; dug[a] = g.dugum(name=a, translation=[float(x) for x in t]); M = np.eye(4, dtype=F); M[3, :3] = -p; ib.append(M)
    for a, (ana, p) in k.K.items():
        if ana: g.j['nodes'][dug[ana]].setdefault('children', []).append(dug[a])
    g.j['skins'] = [dict(joints=list(dug.values()), skeleton=dug['kalca'], inverseBindMatrices=g.eris(np.stack(ib).reshape(-1, 16), 'MAT4', False, None))]
    ek = {a: [round(float(t), 5) for t in x] for a, x in k.E.items()}; ek['basMerkez'] = [round(float(t), 5) for t in k.BC * k.S]; ek['S'] = k.S; m = g.dugum(name='ag', mesh=me, skin=0); kok = g.dugum(name=ad, children=[dug['kalca'], m], extras=ek); g.j['scenes'][0]['nodes'] = [kok]; g.yaz(os.path.join(VARLIK, f'karakter-{ad}.glb'))

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; ad = [x for x in a if x in KIM] or list(KIM)
    for x in ad: yap(x, '--hizli' in a)
