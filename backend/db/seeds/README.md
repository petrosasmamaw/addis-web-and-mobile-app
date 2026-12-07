# Seeds

Implement as idempotent scripts (safe to run twice, use `ON CONFLICT DO NOTHING`).

| Script | Content |
|---|---|
| `npm run seed:admin` | Creates the super admin from `SEED_ADMIN_*` in `.env`. Skips if a super_admin exists. |
| `npm run seed:categories` | Category tree below |
| `npm run seed:skills` | Skills list below |

## Categories (parent → children)

- Cables & Wires → House wiring cable, Flexible cable, Armored cable, Coaxial & data cable
- Lighting → LED bulbs, Tube lights, Flood lights, Street lights, Decorative lighting
- Switches & Sockets → Wall switches, Sockets, Extension cords, Plugs & adapters
- Circuit Protection → Circuit breakers, Distribution boards, Fuses, Surge protectors, RCD / ELCB
- Solar & Power → Solar panels, Inverters, Batteries, Charge controllers, Generators, Voltage stabilizers
- Motors & Pumps → Electric motors, Water pumps, Contactors & relays
- Home Appliances → Heaters & kettles, Fans & coolers, Irons, Small kitchen appliances
- Tools & Testing → Multimeters, Hand tools, Power tools, Cable tools
- Security & Automation → CCTV cameras, Alarms, Intercoms, Smart home
- Conduits & Accessories → Conduit pipes, Junction boxes, Cable trays, Tapes & clips

## Skills

House wiring, Industrial wiring, Solar installation, Generator installation, Distribution board & panel work, Lighting installation, CCTV & security systems, Electric motor repair, Appliance repair, Earthing & lightning protection, Electrical maintenance, Electrical inspection & testing
