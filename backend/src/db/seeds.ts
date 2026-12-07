import bcrypt from 'bcryptjs';
import { normalizeEthiopianPhone } from '../utils/phone.js';
import { slugify } from '../utils/slug.js';
import type { Queryable } from './pool.js';

/** Category tree from db/seeds/README.md. Icons are lucide-react names. */
export const CATEGORY_TREE: { name: string; icon: string; children: string[] }[] = [
  { name: 'Cables & Wires', icon: 'cable', children: ['House wiring cable', 'Flexible cable', 'Armored cable', 'Aluminium & overhead cable', 'Coaxial & data cable'] },
  { name: 'Lighting', icon: 'lightbulb', children: ['LED bulbs', 'Tube & panel lights', 'Flood lights', 'Street lights', 'Decorative lighting', 'Emergency lights'] },
  { name: 'Switches & Sockets', icon: 'toggle-right', children: ['Wall switches', 'Sockets', 'Extension cords', 'Plugs & adapters', 'Dimmers & timers'] },
  { name: 'Circuit Protection', icon: 'shield-check', children: ['Circuit breakers', 'Distribution boards', 'Fuses', 'Surge protectors', 'RCD / ELCB', 'Changeover switches'] },
  { name: 'Solar Energy', icon: 'sun', children: ['Solar panels', 'Solar inverters', 'Charge controllers', 'Solar batteries', 'Solar water pumps', 'Mounting & accessories'] },
  { name: 'Power Backup', icon: 'battery-charging', children: ['Inverters & UPS', 'Batteries', 'Generators', 'Voltage stabilizers', 'Transformers'] },
  { name: 'Motors & Pumps', icon: 'cog', children: ['Electric motors', 'Water pumps', 'Contactors & relays', 'Motor starters', 'Variable speed drives'] },
  { name: 'Home Appliances', icon: 'plug', children: ['Heaters & kettles', 'Fans & coolers', 'Irons', 'Small kitchen appliances', 'Water heaters'] },
  { name: 'Security & Smart Home', icon: 'cctv', children: ['CCTV cameras', 'Alarms', 'Intercoms & doorbells', 'Smart home devices'] },
  { name: 'Data & Networking', icon: 'network', children: ['Network cables & connectors', 'Routers & switches', 'Telephone accessories', 'TV & antenna'] },
  { name: 'Tools & Testing', icon: 'wrench', children: ['Multimeters & testers', 'Hand tools', 'Power tools', 'Cable tools', 'Safety gear'] },
  { name: 'Installation Accessories', icon: 'box', children: ['Conduit pipes', 'Junction boxes', 'Cable trays', 'Tapes, clips & ties', 'Earthing materials'] },
];

export const SKILLS = [
  'House wiring',
  'Commercial wiring',
  'Industrial & three-phase wiring',
  'Distribution board & panel work',
  'Lighting installation',
  'Solar installation',
  'Generator & backup power',
  'EV charger installation',
  'CCTV & security systems',
  'Data & network cabling',
  'Electric motor & pump repair',
  'Appliance repair',
  'Earthing & lightning protection',
  'Electrical maintenance',
  'Electrical inspection & testing',
];

/** Idempotent. Returns how many rows were created. */
export async function seedCategories(db: Queryable): Promise<number> {
  let created = 0;
  for (const [i, parent] of CATEGORY_TREE.entries()) {
    const ins = await db.query(
      `INSERT INTO categories (name, slug, icon, sort_order) VALUES ($1, $2, $3, $4)
       ON CONFLICT (slug) DO NOTHING`,
      [parent.name, slugify(parent.name), parent.icon, i],
    );
    created += ins.rowCount ?? 0;
    const { rows } = await db.query<{ id: number }>('SELECT id FROM categories WHERE slug = $1', [
      slugify(parent.name),
    ]);
    const parentId = rows[0]?.id;
    for (const [j, child] of parent.children.entries()) {
      const c = await db.query(
        `INSERT INTO categories (parent_id, name, slug, sort_order) VALUES ($1, $2, $3, $4)
         ON CONFLICT (slug) DO NOTHING`,
        [parentId, child, slugify(child), j],
      );
      created += c.rowCount ?? 0;
    }
  }
  return created;
}

/** Idempotent. Returns how many rows were created. */
export async function seedSkills(db: Queryable): Promise<number> {
  let created = 0;
  for (const name of SKILLS) {
    const r = await db.query(
      'INSERT INTO skills (name, slug) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [name, slugify(name)],
    );
    created += r.rowCount ?? 0;
  }
  return created;
}

export interface AdminSeed {
  name: string;
  phone: string;
  password: string;
  bcryptRounds: number;
}

/** Creates the super admin unless one already exists. Returns true when created. */
export async function seedAdmin(db: Queryable, admin: AdminSeed): Promise<boolean> {
  const existing = await db.query("SELECT 1 FROM users WHERE role = 'super_admin' LIMIT 1");
  if (existing.rowCount) return false;

  const phone = normalizeEthiopianPhone(admin.phone);
  if (!phone) throw new Error(`SEED_ADMIN_PHONE "${admin.phone}" is not a valid Ethiopian mobile number`);

  const hash = await bcrypt.hash(admin.password, admin.bcryptRounds);
  const r = await db.query(
    `INSERT INTO users (role, full_name, phone, password_hash)
     VALUES ('super_admin', $1, $2, $3) ON CONFLICT (phone) DO NOTHING`,
    [admin.name, phone, hash],
  );
  return (r.rowCount ?? 0) > 0;
}
