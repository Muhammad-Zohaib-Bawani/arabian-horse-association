// Sample registry used by DataSource search and transfers. Every horse and owner here is made up.
export type RegHorse = {
  name: string; reg: string; sex: 'Mare' | 'Stallion' | 'Gelding'; color: string; foaled: number
  breed: 'Purebred Arabian' | 'Half-Arabian' | 'Quarter Horse'; sire?: string; dam?: string
  breeder: string; owners: string[]; markings?: string; record?: [string, string, string][]
}

export const ME = 'Jordan Rivera'

export const REGISTRY: RegHorse[] = [
  // foundation lines
  { name: 'SAHARA MOON', reg: 'AHR*401122', sex: 'Stallion', color: 'Grey', foaled: 1998, breed: 'Purebred Arabian', sire: 'DESERT KING', dam: 'BINT ZAHRA', breeder: 'Al Noor Stud', owners: ['Al Noor Stud'] },
  { name: 'BINT SAHRA', reg: 'AHR*417730', sex: 'Mare', color: 'Bay', foaled: 1999, breed: 'Purebred Arabian', sire: 'RAMAH STAR', dam: 'AMIRA BEY', breeder: 'Cedar Hill Farm', owners: ['Cedar Hill Farm'] },
  { name: 'DESERT FALCON', reg: 'AHR*398410', sex: 'Stallion', color: 'Chestnut', foaled: 1997, breed: 'Purebred Arabian', sire: 'FALCON BEY', dam: 'LADY SOLANA', breeder: 'Mesa Verde Arabians', owners: ['Mesa Verde Arabians'] },
  { name: 'NIGHT ORCHID', reg: 'AHR*425901', sex: 'Mare', color: 'Black', foaled: 2000, breed: 'Purebred Arabian', sire: 'SAHARA MOON', dam: 'ORCHID ROSE', breeder: 'Al Noor Stud', owners: ['Al Noor Stud'] },
  { name: 'SILVER CREST', reg: 'AHR*389015', sex: 'Stallion', color: 'Grey', foaled: 1996, breed: 'Purebred Arabian', sire: 'CRESTWIND', dam: 'SILVER LACE', breeder: 'Silver Ridge Arabians', owners: ['Silver Ridge Arabians'] },
  { name: 'LADY JAMILA', reg: 'AHR*409876', sex: 'Mare', color: 'Bay', foaled: 1998, breed: 'Purebred Arabian', sire: 'RAMAH STAR', dam: 'JAMILA', breeder: 'Cedar Hill Farm', owners: ['Cedar Hill Farm'] },
  { name: 'RAMAH STAR', reg: 'AHR*362214', sex: 'Stallion', color: 'Grey', foaled: 1990, breed: 'Purebred Arabian', sire: 'STAR OF RAMAH', dam: 'NEJDA', breeder: 'Ramah Farm', owners: ['Ramah Farm'] },
  { name: 'AMIRA BEY', reg: 'AHR*371190', sex: 'Mare', color: 'Chestnut', foaled: 1992, breed: 'Purebred Arabian', sire: 'FALCON BEY', dam: 'AMIRA', breeder: 'Mesa Verde Arabians', owners: ['Mesa Verde Arabians'] },
  // the horses in this account's stories
  { name: 'ATLAS OF THE SANDS', reg: 'AHR*590001', sex: 'Stallion', color: 'Grey', foaled: 2012, breed: 'Purebred Arabian', sire: 'SAHARA MOON', dam: 'NIGHT ORCHID', breeder: 'Al Noor Stud', owners: ['Silver Ridge Arabians'], markings: 'Star, left hind sock',
    record: [['2019', 'U.S. Nationals', 'Top Ten, Arabian Stallions 4 & Over'], ['2018', 'Region 9 Championship', 'Champion, Arabian Stallions'], ['2016', 'Scottsdale', 'Reserve Champion, Junior Stallions']] },
  { name: 'EMBER KNIGHT', reg: 'AHR*601555', sex: 'Stallion', color: 'Chestnut', foaled: 2016, breed: 'Purebred Arabian', sire: 'DESERT FALCON', dam: 'LADY JAMILA', breeder: 'Mesa Verde Arabians', owners: [ME], markings: 'Blaze, two hind socks',
    record: [['2022', 'Region 8 Championship', 'Champion, Western Pleasure Open'], ['2021', 'Youth Nationals', 'Top Five, Western Pleasure JTR']] },
  { name: 'NOBLE QUEST', reg: 'AHR*579420', sex: 'Stallion', color: 'Bay', foaled: 2010, breed: 'Purebred Arabian', sire: 'SILVER CREST', dam: 'AMIRA BEY', breeder: 'Silver Ridge Arabians', owners: ['Taylor Quinn'], markings: 'Snip',
    record: [['2015', 'U.S. Nationals', 'National Champion, Hunter Pleasure Open']] },
  { name: 'MOONLIGHT SONATA', reg: 'AHR*598877', sex: 'Mare', color: 'Chestnut', foaled: 2014, breed: 'Purebred Arabian', sire: 'RAMAH STAR', dam: 'BINT SAHRA', breeder: 'Casey Morgan', owners: [ME], markings: 'Star and strip' },
  { name: 'DESERT ROSE AF', reg: 'AHR*612034', sex: 'Mare', color: 'Grey', foaled: 2015, breed: 'Purebred Arabian', sire: 'ATLAS OF THE SANDS', dam: 'LADY JAMILA', breeder: 'Cedar Hill Farm', owners: [ME], markings: 'None',
    record: [['2020', 'Canadian Nationals', 'Top Ten, Arabian Mares 4 & Over']] },
  { name: 'DESERT ROSALIND', reg: 'AHR*609112', sex: 'Mare', color: 'Bay', foaled: 2014, breed: 'Purebred Arabian', sire: 'NOBLE QUEST', dam: 'NIGHT ORCHID', breeder: 'Silver Ridge Arabians', owners: [ME], markings: 'Right fore coronet' },
  { name: 'PRAIRIE BELLE', reg: 'AQHA 5822190', sex: 'Mare', color: 'Palomino', foaled: 2013, breed: 'Quarter Horse', breeder: 'Prairie Wind Ranch', owners: [ME] },
  { name: 'GOLDEN HALO', reg: 'HA 0712345', sex: 'Stallion', color: 'Palomino', foaled: 2019, breed: 'Half-Arabian', sire: 'EMBER KNIGHT', dam: 'PRAIRIE BELLE', breeder: ME, owners: [ME], markings: 'Blaze' },
  { name: 'CRIMSON EMBER', reg: 'AHR*655410', sex: 'Gelding', color: 'Chestnut', foaled: 2021, breed: 'Purebred Arabian', sire: 'EMBER KNIGHT', dam: 'MOONLIGHT SONATA', breeder: ME, owners: [ME, 'Alex Rivera'], markings: 'Star, near hind sock',
    record: [['2025', 'Sport Horse Nationals', 'Top Ten, Sport Horse Under Saddle']] },
  { name: 'SANDS OF TIME', reg: 'AHR*662087', sex: 'Mare', color: 'Grey', foaled: 2022, breed: 'Purebred Arabian', sire: 'ATLAS OF THE SANDS', dam: 'DESERT ROSALIND', breeder: ME, owners: [ME] },
  { name: 'ROYAL ZAFIR', reg: 'AHR*648803', sex: 'Stallion', color: 'Bay', foaled: 2020, breed: 'Purebred Arabian', sire: 'NOBLE QUEST', dam: 'DESERT ROSE AF', breeder: ME, owners: ['Taylor Quinn'], markings: 'Star',
    record: [['2024', 'Scottsdale', 'Champion, Arabian Stallions 4 & Over']] },
  { name: 'AL ZAHRA', reg: 'AHR*670311', sex: 'Mare', color: 'Bay', foaled: 2023, breed: 'Purebred Arabian', sire: 'EMBER KNIGHT', dam: 'DESERT ROSE AF', breeder: ME, owners: ['Silver Ridge Arabians'] },
  { name: 'MIDNIGHT ECHO', reg: 'AHR*651920', sex: 'Gelding', color: 'Black', foaled: 2020, breed: 'Purebred Arabian', sire: 'ATLAS OF THE SANDS', dam: 'NIGHT ORCHID', breeder: 'Al Noor Stud', owners: ['Casey Morgan'] },
]

export const byName = (n?: string) => REGISTRY.find((h) => h.name === n)
export const byReg = (reg: string) => REGISTRY.find((h) => h.reg.replace(/\W/g, '') === reg.replace(/\W/g, ''))
export const regSlug = (reg: string) => reg.replace(/\W/g, '')

/** Four generations: [horse, parents, grandparents, great-grandparents], each level sire first. */
export function pedigree(h: RegHorse, gens = 4) {
  const levels: (string | undefined)[][] = [[h.name]]
  for (let g = 1; g < gens; g++) levels.push(levels[g - 1].flatMap((n) => { const x = byName(n); return [x?.sire, x?.dam] }))
  return levels
}

export const progeny = (h: RegHorse) => REGISTRY.filter((x) => x.sire === h.name || x.dam === h.name)

export function search(q: string, filters: { breed?: string; sex?: string } = {}) {
  const words = q.trim().toUpperCase().split(/\s+/).filter(Boolean)
  return REGISTRY.filter((h) => (!filters.breed || h.breed === filters.breed) && (!filters.sex || h.sex === filters.sex)
    && words.every((w) => h.name.includes(w) || h.reg.replace(/\W/g, '').includes(w.replace(/\W/g, '')) || h.owners.some((o) => o.toUpperCase().includes(w))))
}
