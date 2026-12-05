/**
 * Electronics Repair Shop & Service Tickets (Biuro Zleceń Serwisowych)
 *
 * Simulates a realistic commercial repair workshop:
 * - Customer tickets with intake symptoms, device history, and client profiles
 * - Repair budgets, parts cost deductions, and labor payouts
 * - Performance rating (1–5 stars) based on par moves and clean workmanship
 * - Career progression through technician ranks and reputation score
 */

export type ClientTier = 'individual' | 'commercial' | 'industrial' | 'automotive' | 'maker';
export type DeviceCategory = 'embedded' | 'automotive' | 'maker' | 'power' | 'laptop' | 'gpu' | 'mobile';

export interface ServiceTicket {
  id: string;
  scenarioId: string;
  customer: {
    name: string;
    organization?: string;
    tier: ClientTier;
  };
  device: {
    model: string;
    serialNumber: string;
    category: DeviceCategory;
  };
  faultReport: {
    title: { pl: string; en: string };
    description: { pl: string; en: string };
    symptoms: { pl: string[]; en: string[] };
  };
  difficulty: 1 | 2 | 3 | 4 | 5;
  budget: number; // in PLN / credits
  laborPayout: number;
  par: number;
}

export interface TicketRecord {
  ticketId: string;
  scenarioId: string;
  completedAt: string;
  moves: number;
  stars: number; // 1 to 5
  payoutEarned: number;
  partsCost: number;
  netProfit: number;
}

export interface WorkshopProfile {
  reputationScore: number;
  totalFunds: number;
  completedTickets: Record<string, TicketRecord>;
  activeTicketId: string | null;
}

export interface WorkshopRank {
  minRep: number;
  titlePl: string;
  titleEn: string;
  badge: string;
}

export const WORKSHOP_RANKS: WorkshopRank[] = [
  { minRep: 0, titlePl: 'Młodszy Serwisant SMD', titleEn: 'Junior SMD Technician', badge: '🥉' },
  { minRep: 120, titlePl: 'Technik Napraw Płyt PCB', titleEn: 'PCB Repair Technician', badge: '🥈' },
  { minRep: 350, titlePl: 'Specjalista Diagnostyki Zasilania', titleEn: 'Power Rail Diagnostic Specialist', badge: '🥇' },
  { minRep: 700, titlePl: 'Główny Inżynier Serwisu i Rewersji', titleEn: 'Lead Service & Reverse Engineer', badge: '🏆' },
];

export const SERVICE_TICKETS: ServiceTicket[] = [
  {
    id: 'TICK-MAC-301',
    scenarioId: 'builtin-laptop-ppbus-short',
    customer: {
      name: 'Krzysztof Dąbrowski',
      organization: 'Studio Montażu Video 4K',
      tier: 'commercial',
    },
    device: {
      model: 'MacBook Pro 13" A1708 (820-00840)',
      serialNumber: 'C02W9308HV29',
      category: 'laptop',
    },
    faultReport: {
      title: {
        pl: 'Brak reakcji na USB-C, zwarcie szyny głównej PPBUS_G3H',
        en: 'Completely dead on USB-C, short circuit on PPBUS_G3H',
      },
      description: {
        pl: 'Laptop montażysty wyłączył się podczas renderingu i już się nie uruchamia. Na mierniku USB-C pobiera jedynie 5V 0.03A (brak negocjacji 20V Power Delivery). Główna szyna 12.6V wykazuje pełne zwarcie do masy. Podejrzenie przebicia pękniętego kondensatora ceramicznego MLCC w filtracji przetwornicy procesora.',
        en: 'Video editing MacBook shut down abruptly during render and will not turn on. USB-C amp meter draws only 5V 0.03A. Main 12.6V PPBUS rail reads a dead short to ground. Suspected cracked MLCC filter capacitor breakdown near the CPU buck stage.',
      },
      symptoms: {
        pl: [
          'Dioda systemowa D_SYS_OK nie świeci',
          'Napięcie TP_PPBUS wynosi 0.00 V (zamiast 12.6 V)',
          'Rezystancja TP_PPBUS do GND wynosi ~0.2 Ω (zwarcie szyny)',
          'Bezpiecznik F7000 jest spalony / przerwany',
        ],
        en: [
          'D_SYS_OK green indicator stays off',
          'TP_PPBUS voltage is 0.00 V (nominal 12.6 V)',
          'TP_PPBUS to GND resistance is ~0.2 Ω (direct short)',
          'Fuse F7000 is open / blown',
        ],
      },
    },
    difficulty: 4,
    budget: 650,
    laborPayout: 520,
    par: 2,
  },
  {
    id: 'TICK-GPU-401',
    scenarioId: 'builtin-gpu-vcore-short',
    customer: {
      name: 'Artur Pawlak',
      organization: 'E-Sports Arena Katowice',
      tier: 'commercial',
    },
    device: {
      model: 'NVIDIA GeForce RTX 3080 Founders Edition 10GB',
      serialNumber: 'SN-RTX3080-88102',
      category: 'gpu',
    },
    faultReport: {
      title: {
        pl: 'Karta graficzna wyłącza zasilacz ATX (zwarcie 12V PCIe)',
        en: 'GPU trips ATX power supply immediately (12V PCIe short)',
      },
      description: {
        pl: 'Po włączeniu komputera słychać tylko kliknięcie zabezpieczenia przeciwzwarciowego zasilacza (SCP) i komputer natychmiast gaśnie. Pomiary na złączu 8-pin PCIe wykazują zwarcie 0.05 Ω. Podejrzenie przebitego tranzystora DrMOS górnego klucza (High-Side) na sekcji zasilania rdzenia GA102.',
        en: 'When powering on the PC, the power supply clicks into short-circuit protection (SCP) and shuts down immediately. The 8-pin PCIe 12V input measures 0.05 Ω to ground. Suspected high-side DrMOS power stage MOSFET failure on the GA102 core VRM.',
      },
      symptoms: {
        pl: [
          'Zasilacz natychmiast odcina zasilanie (0.05 Ω na wejściu 12V)',
          'Napięcie TP_VCORE wynosi 0.00 V, brak obrazu',
          'Dioda D_GPU_OK nie świeci',
          'Bezpiecznik sekcji PCIe F_PCIE przepalony',
        ],
        en: [
          'ATX power supply trips SCP (0.05 Ω on 12V rail)',
          'TP_VCORE reads 0.00 V, no display',
          'D_GPU_OK status LED is off',
          'PCIe input fuse F_PCIE is blown',
        ],
      },
    },
    difficulty: 4,
    budget: 950,
    laborPayout: 780,
    par: 2,
  },
  {
    id: 'TICK-PHO-201',
    scenarioId: 'builtin-phone-recovery',
    customer: {
      name: 'Karolina Adamska',
      tier: 'individual',
    },
    device: {
      model: 'Apple iPhone 12 Pro 256GB (A2407)',
      serialNumber: 'F2LDK921098X',
      category: 'mobile',
    },
    faultReport: {
      title: {
        pl: 'Odzyskiwanie danych: Telefon po zalaniu, brak reakcji',
        en: 'Data Recovery: Liquid damaged phone, no boot / charging',
      },
      description: {
        pl: 'Smartfon wpadł do wody podczas wakacji. Klientce zależy wyłącznie na odzyskaniu bezcennych zdjęć dziecka i bazy kontaktów. Telefon nie włącza się i nie ładuje baterii. Na płycie głównej widoczne ślady korozji elektrochemicznej wokół rezystora pomiarowego baterii oraz przerwana ścieżka zasilania głównego VDD_MAIN.',
        en: 'Phone fell into water during vacation. The client urgently needs irreplaceable family photos and contacts recovered. Phone does not boot or charge. Liquid corrosion severed the primary VDD_MAIN track and created a cold solder joint on battery sense shunt R0500.',
      },
      symptoms: {
        pl: [
          'Telefon nie pobiera prądu i nie reaguje na podłączenie kabla',
          'Bateria ma napięcie 3.8V, ale szyna VDD_MAIN ma 0.00 V',
          'Dioda odzyskiwania danych D_RECOVERY_OK nie świeci',
          'Przerwa na ścieżce zasilania i zimny lut na R0500_SENSE',
        ],
        en: [
          'Phone draws zero current and is unresponsive to charger',
          'Battery shows 3.8V, but VDD_MAIN reads 0.00 V',
          'D_RECOVERY_OK indicator is dark',
          'Trace open circuit and cold joint on R0500_SENSE',
        ],
      },
    },
    difficulty: 3,
    budget: 850,
    laborPayout: 680,
    par: 2,
  },
  {
    id: 'TICK-ESP32-101',
    scenarioId: 'builtin-esp32-ldo-short',
    customer: {
      name: 'Marek Wiśniewski',
      organization: 'IoT SmartHome Sp. z o.o.',
      tier: 'commercial',
    },
    device: {
      model: 'ESP32-WROOM-32D DevKit V1',
      serialNumber: 'SN-ESP32-94812',
      category: 'embedded',
    },
    faultReport: {
      title: {
        pl: 'Brak zasilania 3.3V po pomyłce podłączenia shielda',
        en: 'No 3.3V system power after faulty shield connection',
      },
      description: {
        pl: 'Moduł IoT przestał odpowiadać po testach w laboratorium. Czerwona dioda PWR nie świeci. Poprzedni serwisant twierdził, że padł regulator LDO AMS1117, ale po wylutowaniu płyta nadal wykazuje zwarcie.',
        en: 'IoT board stopped responding during lab tests. Power LED remains unlit. A previous technician suspected the AMS1117 LDO, but the board still shorts out.',
      },
      symptoms: {
        pl: [
          'Dioda D1_PWR nie świeci',
          'Napięcie TP_3V3 wynosi 0.00 V',
          'Rezystancja między TP_3V3 a GND bliska 0 Ω (zwarcie szyny 3.3V)',
        ],
        en: [
          'D1_PWR LED is completely dark',
          'TP_3V3 voltage reads 0.00 V',
          'Resistance from TP_3V3 to GND is ~0 Ω (dead short on 3.3V rail)',
        ],
      },
    },
    difficulty: 3,
    budget: 150,
    laborPayout: 110,
    par: 2,
  },
  {
    id: 'TICK-ECU-501',
    scenarioId: 'builtin-diesel-ecu',
    customer: {
      name: 'Tomasz Grabowski',
      organization: 'Diesel-Tech Autoelektronika',
      tier: 'automotive',
    },
    device: {
      model: 'Bosch EDC Common Rail Powertrain ECU',
      serialNumber: 'EDC16C34-88419',
      category: 'automotive',
    },
    faultReport: {
      title: {
        pl: 'Błąd DTC P0641 / P0651 — brak zasilania 5V czujników silnika',
        en: 'DTC P0641 / P0651 — No 5V sensor reference voltage',
      },
      description: {
        pl: 'Pojazd kręci rozrusznikiem, ale brak rozruchu silnika. Komputer diagnostyczny zgłasza błąd napięcia referencyjnego czujników A/B. Logika mikrokontrolera żyje, ale tor zasilania czujnika ciśnienia na szynie common rail (5V) ma 0V.',
        en: 'Engine cranks but does not start. Vehicle diagnostics report DTC P0641/P0651. Main MCU logic powers up, but protected 5V sensor reference rail reads 0V.',
      },
      symptoms: {
        pl: [
          'TP_5V (logika) ma 5.0 V, ale TP_SENS ma 0.0 V',
          'Dioda sensor rail D3_SENS zgaszona',
          'Zwarcie do masy na linii TP_SENS (omomierz pokazuje ~0 Ω)',
        ],
        en: [
          'TP_5V (logic) is nominal 5.0 V, but TP_SENS is 0.0 V',
          'Sensor supply LED D3_SENS unlit',
          'Direct short to ground on TP_SENS rail (~0 Ω)',
        ],
      },
    },
    difficulty: 4,
    budget: 320,
    laborPayout: 240,
    par: 3,
  },
  {
    id: 'TICK-UNO-201',
    scenarioId: 'builtin-arduino-polyfuse',
    customer: {
      name: 'Koło Naukowe Robotyki Politechniki',
      organization: 'KNR Robocraft',
      tier: 'maker',
    },
    device: {
      model: 'Arduino Uno R3 Microcontroller Board',
      serialNumber: 'UNO-R3-REV3-049',
      category: 'maker',
    },
    faultReport: {
      title: {
        pl: 'Płytka martwa przy zasilaniu z kabla USB Type-B',
        en: 'Board completely dead over USB Type-B cable',
      },
      description: {
        pl: 'Studenci podczas montażu robota przypadkowo zrobili zwarcie na stykach serwomechanizmu. Od tego czasu zielona dioda ON nie świeci po podłączeniu do komputera, a komputer zgłasza błąd poboru prądu z portu.',
        en: 'Students accidentally shorted servo power leads. Since then, the green ON LED does not light when plugged into USB, and the PC reports a port power fault.',
      },
      symptoms: {
        pl: [
          'Napięcie 5V z kabla dochodzi tylko do pinu 1 bezpiecznika polimerowego',
          'Bezpiecznik F1 wykazuje stan rozwarcia (OL)',
          'Zimny lut na diodzie zabezpieczającej D1_M7',
        ],
        en: [
          '5V USB arrives only at polyfuse pin 1',
          'Polyfuse F1 reads open circuit (OL)',
          'Dull cold joint on protection diode D1_M7',
        ],
      },
    },
    difficulty: 2,
    budget: 90,
    laborPayout: 65,
    par: 2,
  },
  {
    id: 'TICK-FL-001',
    scenarioId: 'builtin-first-light',
    customer: {
      name: 'Janusz Kowalczyk',
      organization: 'Prywatny użytkownik',
      tier: 'individual',
    },
    device: {
      model: 'Kieszonkowa Latarka PCB Rev A',
      serialNumber: 'FL-REV-A-012',
      category: 'maker',
    },
    faultReport: {
      title: {
        pl: 'Latarka nie świeci po wciśnięciu przycisku SW1',
        en: 'Flashlight does not illuminate when pressing SW1',
      },
      description: {
        pl: 'Fabrycznie nowa latarka zmontowana z zestawu DIY nie działa. Bateria pastylkowa CR2032 jest naładowana (3.0 V), przycisk klika, ale czerwona dioda LED D1 pozostaje ciemna.',
        en: 'Brand new DIY flashlight kit does not turn on. CR2032 coin cell is fresh (3.0 V), button clicks, but red LED D1 stays dark.',
      },
      symptoms: {
        pl: [
          'Bateria sprawna (~3.0 V)',
          'Przerwa na ścieżce sygnałowej prowadzącej do anody LED',
        ],
        en: [
          'Battery healthy (~3.0 V)',
          'Physical copper hairline break on trace to LED anode',
        ],
      },
    },
    difficulty: 1,
    budget: 50,
    laborPayout: 40,
    par: 1,
  },
  {
    id: 'TICK-TUT-002',
    scenarioId: 'builtin-tut-cold-joint',
    customer: {
      name: 'Anna Nowak',
      organization: 'FabLab Edu',
      tier: 'individual',
    },
    device: {
      model: 'Edukacyjna płytka szkoleniowa LED',
      serialNumber: 'EDU-COIN-002',
      category: 'maker',
    },
    faultReport: {
      title: {
        pl: 'Brak przepływu prądu — wadliwy lut rezystora R1',
        en: 'Zero current flow — defective R1 solder joint',
      },
      description: {
        pl: 'Ścieżki na górnej stronie są nienaruszone, bateria 3V sprawna, a zielona dioda D1 nie świeci. Wymagana inspekcja strony spodniej.',
        en: 'Top traces intact, 3V battery full, green LED D1 dark. Underside solder inspection required.',
      },
      symptoms: {
        pl: ['Matowy, ziarnisty lut na padzie R1.1', 'Prąd w obwodzie: 0 mA'],
        en: ['Dull, grainy cold joint on pad R1.1', 'Circuit current: 0 mA'],
      },
    },
    difficulty: 1,
    budget: 45,
    laborPayout: 35,
    par: 1,
  },
  {
    id: 'TICK-TUT-003',
    scenarioId: 'builtin-tut-solder-bridge',
    customer: {
      name: 'Krzysztof Zieliński',
      organization: 'Hobby Elektronik',
      tier: 'individual',
    },
    device: {
      model: 'Wskaźnik LED zasilania bateryjnego',
      serialNumber: 'EDU-BRIDGE-003',
      category: 'maker',
    },
    faultReport: {
      title: {
        pl: 'Bateria rozładowuje się błyskawicznie, LED nie świeci',
        en: 'Battery drains rapidly, LED dark',
      },
      description: {
        pl: 'Zasilacz wskazuje pobór ~28 mA, ale czerwona dioda D1 jest ciemna. Prąd omija strukturę diody.',
        en: 'Supply delivers ~28 mA, but red LED D1 is off. Current bypasses the LED junction.',
      },
      symptoms: {
        pl: ['Mostek lutowniczy (blob) między nóżkami D1 na spodzie płyty'],
        en: ['Solder bridge blob between D1 legs on bottom layer'],
      },
    },
    difficulty: 1,
    budget: 45,
    laborPayout: 35,
    par: 1,
  },
  {
    id: 'TICK-TUT-004',
    scenarioId: 'builtin-tut-polarity',
    customer: {
      name: 'Michał Lewandowski',
      organization: 'Prywatny klient',
      tier: 'individual',
    },
    device: {
      model: 'Moduł wskaźnika jednokierunkowego',
      serialNumber: 'EDU-POL-004',
      category: 'maker',
    },
    faultReport: {
      title: {
        pl: 'Dioda zamontowana odwrotnie (zła polaryzacja)',
        en: 'Diode reverse mounted (polarity fault)',
      },
      description: {
        pl: 'Po zmontowaniu układu żółta dioda LED D1 nie świeci. Pomiary wskazują zaporowe spolaryzowanie złącza.',
        en: 'After assembly, yellow LED D1 does not turn on. Measurements indicate reverse-biased junction.',
      },
      symptoms: {
        pl: ['Dioda wlutowana katodą do plusa zasilania'],
        en: ['LED soldered with cathode to positive rail'],
      },
    },
    difficulty: 1,
    budget: 45,
    laborPayout: 35,
    par: 1,
  },
  {
    id: 'TICK-TUT-005',
    scenarioId: 'builtin-tut-resistor',
    customer: {
      name: 'Rafał Kamiński',
      organization: 'Koło Młodych Elektroników',
      tier: 'maker',
    },
    device: {
      model: 'Linia sygnalizacyjna 5V USB',
      serialNumber: 'EDU-RES-005',
      category: 'maker',
    },
    faultReport: {
      title: {
        pl: 'Błędna wartość rezystora — dioda LED ledwo jarzy',
        en: 'Incorrect resistor value — LED barely visible',
      },
      description: {
        pl: 'Zamiast rezystora 150 Ω wlutowano element o wartości 100 kΩ z niewłaściwej przegródki w magazynie części.',
        en: 'Instead of 150 Ω, a 100 kΩ resistor was fitted from the wrong storage bin.',
      },
      symptoms: {
        pl: ['Prąd płynący przez niebieską LED wynosi zaledwie 0.02 mA zamiast ~13 mA'],
        en: ['Blue LED current is only 0.02 mA instead of expected ~13 mA'],
      },
    },
    difficulty: 1,
    budget: 50,
    laborPayout: 40,
    par: 1,
  },
  {
    id: 'TICK-TUT-006',
    scenarioId: 'builtin-tut-divider',
    customer: {
      name: 'Piotr Szymański',
      organization: 'Laboratorium Pomiarowe',
      tier: 'commercial',
    },
    device: {
      model: 'Wzorzec napięcia odniesienia 2.5V',
      serialNumber: 'EDU-DIV-006',
      category: 'power',
    },
    faultReport: {
      title: {
        pl: 'Punkt pomiarowy TP1 ma 5.0 V zamiast oczekiwanych 2.5 V',
        en: 'Test point TP1 reads 5.0 V instead of expected 2.5 V',
      },
      description: {
        pl: 'Dzielnik napięcia nie dzieli sygnału na pół z powodu brakującego dolnego rezystora R2 w obwodzie.',
        en: 'Voltage divider does not split supply due to missing pull-down resistor R2.',
      },
      symptoms: {
        pl: ['Nieobsadzone pole lutownicze R2', 'Napięcie wyjściowe równe napięciu wejściowemu'],
        en: ['Unpopulated R2 footprint', 'Output voltage equals input supply rail'],
      },
    },
    difficulty: 1,
    budget: 50,
    laborPayout: 40,
    par: 1,
  },
];

const WORKSHOP_STORAGE_KEY = 'openbreadboard_workshop_profile';
const LEGACY_WORKSHOP_STORAGE_KEY = 'deadboard_workshop_profile';
let memProfile: WorkshopProfile | null = null;

export function resetWorkshopProfileForTest(): void {
  memProfile = null;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(WORKSHOP_STORAGE_KEY);
      localStorage.removeItem(LEGACY_WORKSHOP_STORAGE_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}

export function getWorkshopProfile(): WorkshopProfile {
  try {
    const raw =
      typeof localStorage !== 'undefined'
        ? (localStorage.getItem(WORKSHOP_STORAGE_KEY) ?? localStorage.getItem(LEGACY_WORKSHOP_STORAGE_KEY))
        : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed === 'object' && parsed !== null) {
        memProfile = {
          reputationScore: Number(parsed.reputationScore) || 0,
          totalFunds: typeof parsed.totalFunds === 'number' && Number.isFinite(parsed.totalFunds) ? parsed.totalFunds : 100, // starting fund
          completedTickets: parsed.completedTickets || {},
          activeTicketId: parsed.activeTicketId || null,
        };
        return structuredClone(memProfile);
      }
    }
  } catch {
    // fallback to in-memory profile
  }
  if (!memProfile) {
    memProfile = {
      reputationScore: 0,
      totalFunds: 100,
      completedTickets: {},
      activeTicketId: null,
    };
  }
  return structuredClone(memProfile);
}

export function saveWorkshopProfile(profile: WorkshopProfile): void {
  memProfile = structuredClone(profile);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(WORKSHOP_STORAGE_KEY, JSON.stringify(profile));
    }
  } catch {
    // Ignore storage issues
  }
}

export function getCurrentRank(reputationScore: number): WorkshopRank {
  let active = WORKSHOP_RANKS[0];
  for (const r of WORKSHOP_RANKS) {
    if (reputationScore >= r.minRep) active = r;
  }
  return active;
}

export function getTicketById(ticketId: string): ServiceTicket | undefined {
  return SERVICE_TICKETS.find((t) => t.id === ticketId);
}

export function getTicketByScenarioId(scenarioId: string): ServiceTicket | undefined {
  return SERVICE_TICKETS.find((t) => t.scenarioId === scenarioId);
}

/**
 * Calculates stars, reputation gain, and net profit for a ticket.
 */
export function calculateTicketScore(
  ticket: ServiceTicket,
  moves: number,
  partsCost = 0,
): { stars: number; payout: number; netProfit: number; repGain: number } {
  // Par or fewer moves yields 5 stars, +1 move = 4 stars, +2 = 3 stars, etc. (min 1 star)
  const diff = moves - ticket.par;
  let stars = 5;
  if (diff > 0) stars = Math.max(1, 5 - diff);

  // Bonus for perfect score
  const perfectBonus = stars === 5 ? Math.round(ticket.laborPayout * 0.25) : 0;
  const payout = ticket.laborPayout + perfectBonus;
  const netProfit = Math.max(0, payout - partsCost);
  const repGain = stars * 15 + (stars === 5 ? 25 : 0);

  return { stars, payout, netProfit, repGain };
}

/**
 * Marks ticket as accepted and sets it as the active workshop contract.
 */
export function acceptTicket(ticketId: string): WorkshopProfile {
  const profile = getWorkshopProfile();
  profile.activeTicketId = ticketId;
  saveWorkshopProfile(profile);
  return profile;
}

/**
 * Records completed ticket, awards profit and reputation, and clears active ticket.
 */
export function completeTicket(
  ticketId: string,
  moves: number,
  partsCost = 0,
): { record: TicketRecord; profile: WorkshopProfile } {
  const profile = getWorkshopProfile();
  const ticket = getTicketById(ticketId);
  if (!ticket) throw new Error(`Unknown ticket: ${ticketId}`);

  const score = calculateTicketScore(ticket, moves, partsCost);
  const record: TicketRecord = {
    ticketId,
    scenarioId: ticket.scenarioId,
    completedAt: new Date().toISOString(),
    moves,
    stars: score.stars,
    payoutEarned: score.payout,
    partsCost,
    netProfit: score.netProfit,
  };

  profile.completedTickets[ticketId] = record;
  profile.totalFunds += score.netProfit;
  profile.reputationScore += score.repGain;
  if (profile.activeTicketId === ticketId) {
    profile.activeTicketId = null;
  }
  saveWorkshopProfile(profile);

  return { record, profile };
}
