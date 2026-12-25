import * as THREE from 'three';
import { makeRng, type Rng } from '../core/math.ts';
import { SITES } from './derived.ts';
import { PLACES } from './mapData.ts';

export type UV = [number, number, number, number];
const SIZE = 2048;
const TALL = 3584;
const FONT = '"Anek Bangla Variable", "Nirmala UI", sans-serif';

/** Fictional shop names in the everyday style of a Bangladeshi bazaar. */
const SHOPS: [string, string][] = [
  ['মায়ের দোয়া স্টোর', 'মুদি ও মনোহারি'], ['ভাই ভাই টেলিকম', 'ফ্লেক্সিলোড · সার্ভিসিং'], ['বিসমিল্লাহ হোটেল', 'ভাত · বিরিয়ানি · নাস্তা'],
  ['জংশন ফার্মেসি', 'সকল প্রকার ঔষধ'], ['ডাকাতিয়া বস্ত্রালয়', 'শাড়ি · লুঙ্গি · থ্রি-পিস'], ['কুমিল্লা মিষ্টি ভান্ডার', 'রসমালাই · দই'],
  ['সোনার বাংলা হার্ডওয়্যার', 'রড · সিমেন্ট · টিন'], ['নিউ লাকসাম মোটরস', 'মোটরসাইকেল পার্টস'], ['আল মদিনা ট্রেডার্স', 'চাল · ডাল · তেল'],
  ['রুপালী সেলুন', 'চুল কাটা · শেভ'], ['গ্রামীণ লাইব্রেরি', 'বই · খাতা · কলম'], ['স্টেশন চা ঘর', 'চা · বিস্কুট · পান'],
  ['জননী ইলেকট্রনিক্স', 'টিভি · ফ্যান · লাইট'], ['পদ্মা সুজ', 'জুতা ও স্যান্ডেল'], ['আধুনিক টেইলার্স', 'প্যান্ট · শার্ট · পাঞ্জাবি'],
  ['ফ্রেশ কনফেকশনারি', 'কেক · বিস্কুট · কোমল পানীয়'], ['সততা স্টোর', 'পাইকারি ও খুচরা'], ['মদিনা ফল ভান্ডার', 'তাজা ফল'],
  ['কৃষক বীজ ঘর', 'সার · বীজ · কীটনাশক'], ['শাপলা স্টুডিও', 'ছবি · ফটোকপি'], ['একতা ফার্নিচার', 'খাট · আলমারি'],
];
/** What each shop above has on show. */
const TRADE = ['grocery', 'phone', 'food', 'pharmacy', 'cloth', 'food', 'hardware', 'hardware', 'sacks', 'salon', 'books', 'food', 'electronics', 'shoes', 'cloth', 'grocery', 'grocery', 'fruit', 'sacks', 'phone', 'furniture'];
const SIGN_STYLES = [
  ['#0c5c3b', '#ffd84a', '#ffffff'], ['#b3202a', '#ffffff', '#ffe06a'], ['#103f86', '#ffffff', '#ffd84a'],
  ['#f4c21b', '#8d1420', '#173a22'], ['#f3efe2', '#a4161f', '#14507a'], ['#5a1a6b', '#ffe15c', '#ffffff'], ['#0a6d7c', '#ffffff', '#ffe06a'],
];

/** Marks a pane as glass: the window materials read the lower alpha and mirror the sky there. */
function pane(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = 'rgba(0,0,0,.2)';
  c.fillRect(x, y, w, h);
  c.restore();
}

export class Atlas {
  canvas = document.createElement('canvas');
  ctx: CanvasRenderingContext2D;
  uv: Record<string, UV> = {};
  shopSigns: string[] = [];
  trade: Record<string, string> = {};
  private x = 0;
  private y = 0;
  private row = 0;
  texture!: THREE.CanvasTexture;
  /** A second sheet with the boards of every named place. */
  names!: THREE.CanvasTexture;
  private tall = TALL;
  /** The name sheet is drawn at three quarters, so that it fits the 4096 pixels every phone can take. */
  private k = 1;

  constructor() {
    this.canvas.width = SIZE;
    this.canvas.height = TALL;
    this.ctx = this.canvas.getContext('2d')!;
    this.draw(makeRng(42));
    this.texture = this.finish();
    this.canvas = document.createElement('canvas');
    this.k = 0.75;
    // As tall as the boards need: ten to a row, then the plates six to a row, and one spare row.
    this.canvas.width = SIZE;
    this.canvas.height = this.tall = Math.ceil((Math.ceil((PLACES.length + 10) / 10) * 76 + Math.ceil(SITES.length / 6) * 64 + 80) / 256) * 256;
    this.ctx = this.canvas.getContext('2d')!;
    this.x = this.y = this.row = 0;
    this.drawNames();
    this.names = this.finish();
  }

  private finish() {
    const t = new THREE.CanvasTexture(this.canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  private drawNames() {
    const boards: [string, string, string][] = [
      ['station', 'রেলস্টেশন', 'RAILWAY STATION'], ['nawabbari', 'নবাব বাড়ি', 'NAWAB BARI'], ['college', 'সরকারি কলেজ', 'GOVT. COLLEGE'], ['health', 'হাসপাতাল', 'HOSPITAL'],
      ['fatehpur', 'ফতেপুর', 'FATEHPUR'], ['dighi', 'জগন্নাথ দীঘি', 'JAGANNATH DIGHI'], ['stadium', 'স্টেডিয়াম', 'STADIUM'], ['bazar', 'লাকসাম বাজার', 'LAKSAM BAZAAR'],
      ['parishad', 'উপজেলা পরিষদ', 'UPAZILA PARISHAD'], ['dakatia', 'ডাকাতিয়া নদী', 'DAKATIA RIVER'],
      ...PLACES.filter((p) => p.union).map((p): [string, string, string] => [p.id, p.bn, p.name.toUpperCase()]),
    ];
    for (const [k, bn, en] of boards) {
      this.add(`name_${k}`, 264, 96, (c) => {
        c.fillStyle = '#f6f3ea';
        c.fillRect(0, 0, 264, 96);
        c.fillStyle = '#1a1a1a';
        c.fillRect(0, 0, 264, 6);
        c.fillRect(0, 90, 264, 6);
        this.text(bn, 132, 37, 38, 244, '#161616', 800);
        this.text(en, 132, 73, 21, 244, '#333', 600);
      });
    }
    [...SITES.map(([id]) => id), 'jamemasjid'].forEach((id, i) => {
      const p = PLACES.find((k) => k.id === (id === 'collegeblock' ? 'college' : id))!;
      const [bg, fg] = id === 'parishad' ? ['#245238', '#ff6a5c'] : [['#0c5c3b', '#ffffff'], ['#103f86', '#ffffff'], ['#7c1f28', '#fff3d0'], ['#f3efe2', '#14507a']][i % 4];
      this.add(`plate_${id}`, 448, 80, (c) => {
        c.fillStyle = bg;
        c.fillRect(0, 0, 448, 80);
        c.strokeStyle = fg;
        c.lineWidth = 3;
        c.strokeRect(4, 4, 440, 72);
        this.text(p.bn, 224, 31, 36, 420, fg, 800);
        this.text(p.name, 224, 61, 19, 420, fg, 600);
      });
    });
  }

  private add(name: string, w0: number, h0: number, fn: (c: CanvasRenderingContext2D) => void) {
    const [w, h] = [w0 * this.k, h0 * this.k];
    if (this.x + w > SIZE) {
      this.x = 0;
      this.y += this.row + 4;
      this.row = 0;
    }
    if (this.y + h > this.tall) throw new Error('Atlas is full');
    const { ctx } = this;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.k, this.k);
    ctx.beginPath();
    ctx.rect(0, 0, w0, h0);
    ctx.clip();
    fn(ctx);
    ctx.restore();
    this.uv[name] = [(this.x + 1) / SIZE, 1 - (this.y + h - 1) / this.tall, (this.x + w - 1) / SIZE, 1 - (this.y + 1) / this.tall];
    this.x += w + 4;
    this.row = Math.max(this.row, h);
  }

  private text(s: string, x: number, y: number, size: number, max: number, color: string, weight = 700, align: CanvasTextAlign = 'center') {
    const c = this.ctx;
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.font = `${weight} ${size}px ${FONT}`;
    c.fillText(s, x, y, max);
  }

  private draw(rng: Rng) {
    // Signs of the photographed town fronts, in our own lettering.
    for (const [k, bg, fg, a, b2] of [['bank', '#8aa92f', '#17201a', 'ব্যাংক, লাকসাম শাখা', 'BANK · LAKSAM BRANCH'], ['bank2', '#17191c', '#f2f2f0', 'ব্যাংক', 'LAKSAM BRANCH'], ['bank3', '#55595c', '#16347a', 'ব্যাংক', 'LAKSAM BRANCH'], ['ag', '#b4b7b6', '#4d5254', 'AG TOWER', ''], ['fashion', '#c2622a', '#f3e2cf', 'ফ্যাশন হাউস', 'FASHION & BEAUTY'], ['super', '#c0151c', '#ffffff', 'সুপার শপ', 'SUPERMARKET'], ['hotel', '#b3141c', '#ffffff', 'হোটেল এন্ড রেস্টুরেন্ট', 'RICE · TEA · BIRYANI'], ['optic', '#d9cfcc', '#b3202a', 'অপটিক্যাল', 'EYE CARE']])
      this.add(`town_${k}`, 254, 52, (c) => {
        c.fillStyle = bg;
        c.fillRect(0, 0, 254, 52);
        this.text(a, 127, b2 ? 21 : 27, b2 ? 28 : 40, 240, fg, 800);
        if (b2) this.text(b2, 127, 42, 11, 230, fg, 700);
      });
    SHOPS.forEach(([a, b], i) => {
      const st = SIGN_STYLES[i % SIGN_STYLES.length];
      this.add(`shop${i}`, 508, 104, (c) => {
        c.fillStyle = st[0];
        c.fillRect(0, 0, 508, 104);
        c.fillStyle = 'rgba(255,255,255,.1)';
        c.beginPath();
        c.arc(rng.range(0, 500), 120, 100, 0, 7);
        c.fill();
        c.strokeStyle = st[2];
        c.lineWidth = 4;
        c.strokeRect(5, 5, 498, 94);
        this.text(a, 254, 42, 50, 470, st[1], 800);
        this.text(b, 254, 80, 23, 460, st[2], 500);
        c.fillStyle = 'rgba(60,45,30,.12)';
        for (let k = 0; k < 24; k++) c.fillRect(rng.range(0, 508), 0, rng.range(1, 7), rng.range(20, 104));
      });
      this.shopSigns.push(`shop${i}`);
      this.trade[`shop${i}`] = `goods_${TRADE[i]}`;
    });
    for (const [n, col] of [['shutterA', '#7d8b8d'], ['shutterB', '#3d6d8a'], ['shutterC', '#4e7d5c'], ['shutterD', '#96583f']]) {
      this.add(n, 200, 200, (c) => {
        c.fillStyle = col;
        c.fillRect(0, 0, 200, 200);
        for (let y = 0; y < 200; y += 10) {
          c.fillStyle = 'rgba(0,0,0,.28)';
          c.fillRect(0, y, 200, 3);
          c.fillStyle = 'rgba(255,255,255,.14)';
          c.fillRect(0, y + 3, 200, 2);
        }
        c.fillStyle = 'rgba(110,70,40,.3)';
        for (let i = 0; i < 24; i++) c.fillRect(rng.range(0, 200), rng.range(60, 200), rng.range(1, 5), rng.range(8, 60));
        c.fillStyle = '#2a2a2a';
        c.fillRect(92, 180, 16, 10);
      });
    }
    // Open shop fronts: what is on show matches the trade on the sign.
    const pal = ['#d63a2f', '#f0b429', '#2f7fc1', '#2f9e58', '#f2efe4', '#e2701d', '#8b3fa0', '#1aa3a3', '#e8d05a'];
    const goods: Record<string, (c: CanvasRenderingContext2D) => void> = {
      grocery: (c) => {
        shelves(c, 5, (x, y) => {
          const w = rng.range(8, 24);
          const h = rng.range(16, 33);
          c.fillStyle = rng.pick(pal);
          c.fillRect(x, y - h, w - 2, h);
          c.fillStyle = 'rgba(255,255,255,.35)';
          c.fillRect(x + 2, y - h + 4, w - 6, 5);
          return w;
        });
        for (let i = 0; i < 9; i++) {
          c.fillStyle = rng.pick(pal);
          for (let j = 0; j < 3; j++) c.fillRect(10 + i * 32, 2 + j * 15, 20, 13);
        }
        counter(c, 210);
      },
      pharmacy: (c) => {
        shelves(c, 6, (x, y) => {
          const w = rng.range(7, 13);
          const h = rng.range(12, 24);
          c.fillStyle = rng.pick(['#f4f6f4', '#e8eef2', '#dfeee6', '#f4e9e4']);
          c.fillRect(x, y - h, w - 1, h);
          c.fillStyle = rng.pick(['#2f7fc1', '#c33a2a', '#2f9e58', '#e2701d']);
          c.fillRect(x, y - h * 0.6, w - 1, 4);
          return w;
        });
        glass(c, 290);
      },
      cloth: (c) => {
        for (let i = 0; i < 13; i++) {
          const col = rng.pick(['#c2275a', '#e0912a', '#1f7d8c', '#5a2f86', '#2f8a4a', '#d8d0bc', '#234f9a', '#a8202a']);
          c.fillStyle = col;
          c.fillRect(6 + i * 22.5, 12, 19, rng.range(110, 135));
          c.fillStyle = 'rgba(255,220,120,.55)';
          c.fillRect(6 + i * 22.5, rng.range(92, 112), 19, 6);
          c.fillStyle = 'rgba(0,0,0,.16)';
          c.fillRect(14 + i * 22.5, 12, 4, 120);
        }
        for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) {
          c.fillStyle = rng.pick(pal);
          c.fillRect(8 + i * 48, 156 + j * 9, 44, 7);
        }
        counter(c, 300);
      },
      books: (c) => shelves(c, 6, (x, y) => {
        const w = rng.range(4, 10);
        const h = rng.range(20, 32);
        c.fillStyle = rng.pick(['#8a2a2a', '#2f4f7a', '#e8dfc4', '#2f6a4a', '#c8952a', '#5a4a6a', '#b8b0a0']);
        c.fillRect(x, y - h, w - 1, h);
        return w;
      }),
      fruit: (c) => {
        for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) {
          const x = 6 + i * 74;
          const y = 66 + r * 54;
          const col = rng.pick(['#e8912a', '#c33a2a', '#7fae3a', '#e8cf4a', '#6a2f4a', '#d8642a']);
          c.fillStyle = '#8a6238';
          c.fillRect(x, y, 68, 24);
          for (let k = 0; k < 16; k++) {
            c.fillStyle = col;
            c.beginPath();
            c.arc(x + 7 + (k % 8) * 7.6, y - 2 - (k > 7 ? 8 : 0), 5.6, 0, 7);
            c.fill();
            c.fillStyle = 'rgba(255,255,255,.35)';
            c.fillRect(x + 5 + (k % 8) * 7.6, y - 5 - (k > 7 ? 8 : 0), 2, 2);
          }
        }
        for (let i = 0; i < 7; i++) for (let k = 0; k < 5; k++) {
          c.fillStyle = '#e8d04a';
          c.fillRect(20 + i * 40 + k * 4, 4, 3, 26 - Math.abs(k - 2) * 4);
        }
      },
      food: (c) => {
        c.fillStyle = '#d8c9a4';
        c.fillRect(0, 0, 300, 120);
        for (let i = 0; i < 3; i++) {
          c.fillStyle = '#6a4a2a';
          c.fillRect(20 + i * 92, 96, 74, 8);
          c.fillRect(26 + i * 92, 104, 6, 40);
          c.fillRect(82 + i * 92, 104, 6, 40);
        }
        for (let i = 0; i < 4; i++) {
          c.fillStyle = '#b8bcc0';
          c.beginPath();
          c.ellipse(40 + i * 72, 186, 30, 24, 0, 0, 7);
          c.fill();
          c.fillStyle = '#7d8286';
          c.fillRect(10 + i * 72, 168, 60, 7);
        }
        c.fillStyle = 'rgba(200,225,230,.5)';
        c.fillRect(0, 200, 300, 70);
        for (let i = 0; i < 40; i++) {
          c.fillStyle = rng.pick(['#f4ead0', '#c8742a', '#e8b04a', '#f8f4e8']);
          c.beginPath();
          c.arc(12 + (i % 20) * 14.5, 226 + Math.floor(i / 20) * 24, 6, 0, 7);
          c.fill();
        }
      },
      sacks: (c) => {
        for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) {
          c.fillStyle = rng.pick(['#e8e0cc', '#d8c79a', '#f0ece0', '#c9b27a']);
          c.beginPath();
          c.ellipse(28 + i * 49 + (r % 2) * 10, 240 - r * 40, 27, 21, 0, 0, 7);
          c.fill();
          c.fillStyle = rng.pick(['#2f7a4a', '#b3202a', '#1f5fa8']);
          c.fillRect(16 + i * 49 + (r % 2) * 10, 236 - r * 40, 24, 5);
        }
        for (let i = 0; i < 14; i++) {
          c.fillStyle = rng.pick(['#e8b82a', '#d8d0bc', '#2f7a4a']);
          c.fillRect(8 + i * 21, 46, 15, 34);
        }
      },
      hardware: (c) => {
        for (let i = 0; i < 12; i++) {
          c.strokeStyle = rng.pick(['#2f7fc1', '#e2701d', '#d8d8d0', '#2a2a2a', '#c33a2a']);
          c.lineWidth = 6;
          c.beginPath();
          c.arc(30 + (i % 6) * 48, 36 + Math.floor(i / 6) * 50, 16, 0, 7);
          c.stroke();
        }
        for (let i = 0; i < 24; i++) {
          c.fillStyle = rng.pick(['#9aa0a4', '#6f7478', '#b8bcbf', '#c9803a']);
          c.fillRect(8 + i * 12, 118, 5, rng.range(80, 120));
        }
        for (let i = 0; i < 6; i++) {
          c.fillStyle = rng.pick(['#f0f0ec', '#2f7fc1', '#c33a2a']);
          c.fillRect(10 + i * 48, 224, 36, 40);
        }
      },
      electronics: (c) => {
        for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) {
          c.fillStyle = '#14181c';
          c.fillRect(8 + i * 73, 12 + r * 66, 66, 48);
          c.fillStyle = rng.pick(['#2f6fb0', '#1f8a6a', '#a83a5a', '#38424a', '#d8a02a']);
          c.fillRect(12 + i * 73, 16 + r * 66, 58, 38);
          c.fillStyle = 'rgba(255,255,255,.2)';
          c.fillRect(12 + i * 73, 16 + r * 66, 24, 38);
        }
        glass(c, 290);
      },
      phone: (c) => {
        for (let i = 0; i < 6; i++) {
          c.fillStyle = rng.pick(['#e2007a', '#0a9a4a', '#e8461f', '#f4c21b', '#1f5fa8']);
          c.fillRect(6 + i * 49, 10, 44, 74);
          c.fillStyle = 'rgba(255,255,255,.75)';
          c.fillRect(12 + i * 49, 22, 32, 18);
          c.fillRect(12 + i * 49, 54, 32, 5);
        }
        shelves(c, 2, (x, y) => {
          c.fillStyle = rng.pick(['#1c2226', '#e8e8e4', '#3a5a8a']);
          c.fillRect(x, y - 26, 13, 26);
          return 18;
        }, 90);
        glass(c, 290);
      },
      shoes: (c) => shelves(c, 6, (x, y) => {
        c.fillStyle = rng.pick(['#2a1c14', '#7a4a2a', '#c8c0b0', '#a8202a', '#1c2a4a', '#111111']);
        c.beginPath();
        c.ellipse(x + 11, y - 5, 11, 5, 0, 0, 7);
        c.fill();
        c.fillRect(x + 1, y - 14, 9, 10);
        return 25;
      }),
      salon: (c) => {
        c.fillStyle = '#bfe0e4';
        c.fillRect(0, 0, 300, 270);
        for (let i = 0; i < 3; i++) {
          c.fillStyle = '#6a4a2a';
          c.fillRect(12 + i * 96, 20, 84, 110);
          c.fillStyle = '#e8f4f6';
          c.fillRect(18 + i * 96, 26, 72, 98);
          c.fillStyle = '#7a1f2a';
          c.fillRect(30 + i * 96, 150, 48, 62);
          c.fillStyle = '#2a2a2a';
          c.fillRect(48 + i * 96, 212, 12, 44);
        }
      },
      furniture: (c) => {
        for (let i = 0; i < 3; i++) {
          c.fillStyle = rng.pick(['#7a4420', '#93592c', '#5e3216']);
          c.fillRect(10 + i * 97, 20, 84, 190);
          c.strokeStyle = '#3a1f0c';
          c.lineWidth = 4;
          c.strokeRect(16 + i * 97, 28, 34, 172);
          c.strokeRect(54 + i * 97, 28, 34, 172);
        }
        c.fillStyle = '#6a3a1a';
        c.fillRect(0, 220, 300, 12);
      },
    };
    const shelves = (c: CanvasRenderingContext2D, n: number, item: (x: number, y: number) => number, top = 0) => {
      const step = (225 - top) / n;
      for (let s = 0; s < n; s++) {
        const y = top + (s + 1) * step;
        for (let x = 4; x < 288; ) x += item(x, y);
        c.fillStyle = '#8a6a43';
        c.fillRect(0, y, 300, 5);
      }
    };
    const counter = (c: CanvasRenderingContext2D, w: number) => {
      c.fillStyle = '#6b4a2b';
      c.fillRect(0, 226, w, 44);
      c.fillStyle = '#8d653c';
      c.fillRect(0, 222, w, 7);
    };
    const glass = (c: CanvasRenderingContext2D, w: number) => {
      counter(c, w);
      c.fillStyle = 'rgba(190,225,232,.55)';
      c.fillRect(6, 232, w - 12, 30);
      for (let x = 12; x < w - 20; x += 15) {
        c.fillStyle = rng.pick(pal);
        c.fillRect(x, 246, 9, 13);
      }
    };
    for (const [k, paint] of Object.entries(goods)) {
      this.add(`goods_${k}`, 300, 270, (c) => {
        const g = c.createLinearGradient(0, 0, 0, 270);
        g.addColorStop(0, '#6e5a3c');
        g.addColorStop(1, '#2a2118');
        c.fillStyle = g;
        c.fillRect(0, 0, 300, 270);
        paint(c);
      });
    }
    this.add('window', 130, 150, (c) => {
      c.fillStyle = '#e4ddc8';
      c.fillRect(0, 0, 130, 150);
      const g = c.createLinearGradient(0, 0, 130, 150);
      g.addColorStop(0, '#5d7f8f');
      g.addColorStop(0.5, '#2f4654');
      g.addColorStop(1, '#456575');
      c.fillStyle = g;
      c.fillRect(8, 8, 114, 134);
      pane(c, 8, 8, 114, 134);
      c.fillStyle = '#d9d2bd';
      c.fillRect(62, 8, 6, 134);
      c.fillRect(8, 46, 114, 5);
      c.fillStyle = 'rgba(20,20,20,.75)';
      for (let x = 14; x < 122; x += 11) c.fillRect(x, 8, 2, 134);
    });
    // Wooden shutters half open over a dark room, as on the older school and house fronts.
    const shutters = (name: string, leaf: string, line: string) => this.add(name, 130, 150, (c) => {
      c.fillStyle = '#b9b09a';
      c.fillRect(0, 0, 130, 150);
      c.fillStyle = '#1d1a16';
      c.fillRect(7, 7, 116, 136);
      c.fillStyle = 'rgba(150,146,130,.55)';
      for (let x = 36; x < 96; x += 9) c.fillRect(x, 7, 2, 136);
      for (const x0 of [7, 91]) {
        c.fillStyle = leaf;
        c.fillRect(x0, 7, 32, 136);
        c.fillStyle = line;
        for (let y = 14; y < 138; y += 7) c.fillRect(x0 + 4, y, 24, 2.5);
        c.fillRect(x0, 72, 32, 4);
      }
      c.fillStyle = 'rgba(0,0,0,.4)';
      c.fillRect(0, 0, 130, 9);
    });
    shutters('windowWood', '#7a4a2c', '#4f2d18');
    shutters('windowGreen', '#3f6e5c', '#274a3c');
    this.add('windowDark', 130, 150, (c) => {
      c.fillStyle = '#a39d8c';
      c.fillRect(0, 0, 130, 150);
      c.fillStyle = '#22262a';
      c.fillRect(7, 7, 116, 136);
      c.fillStyle = '#34424a';
      c.fillRect(66, 9, 55, 132);
      c.fillStyle = 'rgba(190,60,60,.28)';
      c.fillRect(9, 9, 24, 132);
      pane(c, 9, 9, 112, 132);
      c.strokeStyle = '#8f8a7c';
      c.lineWidth = 3;
      for (const y of [30, 56, 82, 108]) c.strokeRect(12, y, 106, 0.5);
      for (let x = 20; x < 120; x += 15) c.strokeRect(x, 9, 0.5, 132);
      c.fillStyle = 'rgba(0,0,0,.45)';
      c.fillRect(0, 0, 130, 10);
    });
    // Layers of bills pasted on every free pillar.
    for (const [n, cols] of [['posterA', ['#e9e2cf', '#c33a3a', '#f0c94a']], ['posterB', ['#dfe6e4', '#2f6a4a', '#d8742f']]] as const) {
      this.add(n, 60, 200, (c) => {
        c.fillStyle = '#a49c8a';
        c.fillRect(0, 0, 60, 200);
        for (let i = 0; i < 6; i++) {
          c.save();
          c.translate(rng.range(4, 14), i * 32 + rng.range(-4, 4));
          c.rotate(rng.range(-0.05, 0.05));
          c.fillStyle = rng.pick([...cols]);
          c.fillRect(0, 0, 42, 38);
          c.fillStyle = 'rgba(30,30,30,.6)';
          for (let k = 0; k < 4; k++) c.fillRect(4, 6 + k * 7, rng.range(12, 34), 3);
          c.restore();
        }
      });
    }
    this.add('door', 100, 200, (c) => {
      c.fillStyle = '#5b3a21';
      c.fillRect(0, 0, 100, 200);
      c.strokeStyle = '#3c2513';
      c.lineWidth = 5;
      for (const [x, y] of [[8, 10], [54, 10], [8, 105], [54, 105]]) c.strokeRect(x, y, 38, 82);
      c.fillStyle = '#3c2513';
      c.fillRect(48, 0, 4, 200);
    });
    this.add('blueDoor', 100, 200, (c) => {
      c.fillStyle = '#2f6f86';
      c.fillRect(0, 0, 100, 200);
      c.fillStyle = 'rgba(0,0,0,.25)';
      for (let x = 0; x < 100; x += 14) c.fillRect(x, 0, 3, 200);
      c.fillRect(0, 60, 100, 8);
      c.fillRect(0, 140, 100, 8);
    });
    this.add('station', 1000, 150, (c) => {
      // Blue board with yellow lettering, as photographed in 2021.
      c.fillStyle = '#2f79a6';
      c.fillRect(0, 0, 1000, 150);
      c.strokeStyle = '#1d5273';
      c.lineWidth = 8;
      c.strokeRect(8, 8, 984, 134);
      this.text('লাকসাম জংশন স্টেশন', 500, 62, 86, 940, '#f3d36b', 800);
      this.text('বাংলাদেশ রেলওয়ে  ·  LAKSAM JUNCTION', 500, 122, 34, 940, '#f7efd0', 600);
    });
    this.add('school', 620, 100, (c) => {
      c.fillStyle = '#0d5a3a';
      c.fillRect(0, 0, 620, 100);
      this.text('সরকারি প্রাথমিক বিদ্যালয়', 310, 52, 46, 590, '#fff', 700);
    });
    this.add('nawab', 520, 90, (c) => {
      c.fillStyle = '#efe3c3';
      c.fillRect(0, 0, 520, 90);
      this.text('নবাব ফয়জুন্নেছার বাড়ি', 260, 48, 46, 490, '#6d1d16', 700);
    });
    this.add('fuel', 560, 90, (c) => {
      c.fillStyle = '#c4202b';
      c.fillRect(0, 0, 560, 90);
      this.text('লাকসাম ফিলিং স্টেশন', 280, 48, 52, 530, '#fff', 800);
    });
    const board = (name: string, rows: [string, string, string][]) =>
      this.add(name, 480, 60 + rows.length * 62, (c) => {
        const h = 60 + rows.length * 62;
        c.fillStyle = '#0b5a37';
        c.fillRect(0, 0, 480, h);
        c.strokeStyle = '#fff';
        c.lineWidth = 6;
        c.strokeRect(10, 10, 460, h - 20);
        rows.forEach(([bn, en, arrow], i) => {
          const y = 60 + i * 62;
          this.text(bn, 80, y, 40, 190, '#fff', 700, 'left');
          this.text(en, 455, y, 28, 180, '#e9f2ea', 500, 'right');
          this.text(arrow, 44, y, 44, 40, '#fff', 800);
        });
      });
    board('dirN', [['কুমিল্লা', 'Cumilla', '↑'], ['লাকসাম বাজার', 'Bazaar', '←'], ['চৌদ্দগ্রাম', 'Chauddagram', '→']]);
    board('dirS', [['নোয়াখালী', 'Noakhali', '↑'], ['চৌদ্দগ্রাম', 'Chauddagram', '←'], ['লাকসাম বাজার', 'Bazaar', '→']]);
    board('dirW', [['লাকসাম বাজার', 'Bazaar', '↑'], ['নোয়াখালী', 'Noakhali', '←'], ['রেলস্টেশন', 'Railway Stn.', '→']]);
    board('dirE', [['চৌদ্দগ্রাম', 'Chauddagram', '↑'], ['রেলস্টেশন', 'Railway Stn.', '←'], ['নোয়াখালী', 'Noakhali', '→']]);
    const plate = (name: string, bg: string, fg: string, bn: string, en: string) =>
      this.add(name, 560, 100, (c) => {
        c.fillStyle = bg;
        c.fillRect(0, 0, 560, 100);
        this.text(bn, 280, 38, 42, 535, fg, 800);
        this.text(en, 280, 78, 24, 535, fg, 600);
      });
    plate('health', '#f4f4ee', '#b3202a', 'উপজেলা স্বাস্থ্য কমপ্লেক্স', 'UPAZILA HEALTH COMPLEX, LAKSAM');
    plate('parishad', '#0b5a37', '#ffffff', 'উপজেলা পরিষদ, লাকসাম', 'UPAZILA PARISHAD');
    plate('college', '#efe3c3', '#6d1d16', 'নওয়াব ফয়জুন্নেছা সরকারি কলেজ', 'NAWAB FAIZUNNESA GOVT. COLLEGE');
    plate('terminal', '#103f86', '#ffffff', 'লাকসাম বাস টার্মিনাল', 'LAKSAM BUS TERMINAL');
    plate('stadium', '#0a6d7c', '#ffffff', 'লাকসাম স্টেডিয়াম', 'LAKSAM STADIUM');
    plate('cinema', '#b3202a', '#ffe06a', 'পলাশ সিনেমা হল', 'PALASH CINEMA HALL');
    plate('busstop', '#103f86', '#ffffff', 'বাস স্টপ', 'BUS STOP');
    board('welcome', [['লাকসামে স্বাগতম', 'Welcome to Laksam', '★']]);
    const round = (name: string, fn: (c: CanvasRenderingContext2D) => void) =>
      this.add(name, 128, 128, (c) => {
        c.fillStyle = '#fff';
        c.fillRect(0, 0, 128, 128);
        fn(c);
      });
    for (const n of [40, 80]) {
      round(`speed${n}`, (c) => {
        c.strokeStyle = '#d0202a';
        c.lineWidth = 15;
        c.beginPath();
        c.arc(64, 64, 54, 0, 7);
        c.stroke();
        this.text(String(n), 64, 68, 62, 90, '#111', 800);
      });
    }
    round('rail', (c) => {
      c.strokeStyle = '#d0202a';
      c.lineWidth = 13;
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(64, 12);
      c.lineTo(118, 112);
      c.lineTo(10, 112);
      c.closePath();
      c.stroke();
      c.fillStyle = '#111';
      c.fillRect(44, 66, 40, 24);
      c.fillRect(50, 54, 10, 14);
      c.beginPath();
      c.arc(52, 94, 7, 0, 7);
      c.arc(76, 94, 7, 0, 7);
      c.fill();
    });
  }
}
