export interface PhotoCredit {
  src: string
  subject: string
  author: string
  license: string
  page: string
}

const commons = (name: string) => `https://commons.wikimedia.org/wiki/File:${name}`

/** Photos are from Wikimedia Commons; CC BY / CC BY-SA require this attribution. */
export const PHOTO_CREDITS = {
  meridian: {
    src: '/images/meridian.jpg',
    subject: 'Sector V office towers, Salt Lake City',
    author: 'Biswarup Ganguly',
    license: 'CC BY 3.0',
    page: commons('Sector_V_-_Salt_Lake_City_-_Kolkata_20170526114952.jpg'),
  },
  nalban: {
    src: '/images/nalban.jpg',
    subject: 'Nalban, East Kolkata Wetlands',
    author: 'Devinedeb',
    license: 'CC BY-SA 4.0',
    page: commons('Small_Green_island_at_Nalban.jpg'),
  },
  amri: {
    src: '/images/amri.jpg',
    subject: 'AMRI Hospital, Mukundapur (EM Bypass)',
    author: 'Biswarup Ganguly',
    license: 'CC BY-SA 4.0',
    page: commons('AMRI_Hospital_-_230_Barakhola_Lane_-_Mukundapur_-_EM_Bypass_-_Kolkata_20180428171637.jpg'),
  },
  twin: {
    src: '/images/twin.jpg',
    subject: 'Nalban wetland with the Salt Lake skyline',
    author: 'Devinedeb',
    license: 'CC BY-SA 4.0',
    page: commons('The_city_behind_the_Nalban.jpg'),
  },
} satisfies Record<string, PhotoCredit>

const EXTRA: PhotoCredit[] = [
  { src: '/images/nalban-cloudy.jpg', subject: 'Nalban under monsoon cloud', author: 'Devinedeb', license: 'CC BY-SA 4.0', page: commons('Cloudy_weather_in_Nalban.jpg') },
  { src: '/images/lake.jpg', subject: 'An East Kolkata lake', author: 'Sumasa', license: 'CC BY-SA 4.0', page: commons('An_East_Kolkata_lake.jpg') },
  { src: '/images/tower.jpg', subject: 'Arch Water Front, Sector V', author: 'Subhrajyoti07', license: 'CC BY-SA 4.0', page: commons('Arch_Water_Front_-_An_office_building_in_Sector_V_area_of_Saltlake,_Kolkata.jpg') },
  { src: '/images/amri-dhakuria.jpg', subject: 'AMRI Hospital, Dhakuria', author: 'Biswarup Ganguly', license: 'CC BY 3.0', page: commons('AMRI_Hospital_-_Advanced_Medical_Research_Institute_-_Dhakuria_-_Kolkata_2014-02-12_2008.JPG') },
  { src: '/images/sector-v-street.jpg', subject: 'Sector V college street', author: 'B0415nil', license: 'CC BY-SA 4.0', page: commons('NDITA_Salt_Lake_Sector_V_Kolkata_College_more.jpg') },
  { src: '/images/sector-v-green.jpg', subject: 'Sector V green ground', author: 'Biswarup Ganguly', license: 'CC BY 3.0', page: commons('Sector_V_-_Salt_Lake_City_-_Kolkata_20170530120041.jpg') },
  { src: '/images/nalban-embankment.jpg', subject: 'Nalban embankment', author: 'Devinedeb', license: 'CC BY-SA 4.0', page: commons('Embankment_view_of_Nalban.jpg') },
  { src: '/images/nalban-fishing.jpg', subject: 'Fishing in Nalban', author: 'Devinedeb', license: 'CC BY-SA 4.0', page: commons('Fishing_in_Nalban.jpg') },
  { src: '/images/rotary.jpg', subject: 'Rotary Narayana Eye Hospital, Sector V', author: 'Biswarup Ganguly', license: 'CC BY 3.0', page: commons('Rotary_Narayana_Eye_Hospital_-_Block_CN_-_Sector_V_-_Salt_Lake_City_-_Kolkata_20170612144453.jpg') },
]

/** Twelve photos for the hero corridor (the twin-panel photo is separate). */
export const CORRIDOR_PHOTOS: PhotoCredit[] = [
  PHOTO_CREDITS.meridian,
  EXTRA[0],
  PHOTO_CREDITS.amri,
  EXTRA[1],
  EXTRA[2],
  PHOTO_CREDITS.nalban,
  EXTRA[3],
  EXTRA[4],
  EXTRA[5],
  EXTRA[6],
  EXTRA[7],
  EXTRA[8],
]

export const ALL_CREDITS: PhotoCredit[] = [PHOTO_CREDITS.twin, ...CORRIDOR_PHOTOS]
