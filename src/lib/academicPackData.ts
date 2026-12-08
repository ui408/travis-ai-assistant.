export interface PeriodicElement {
  number: number;
  symbol: string;
  name: string;
  mass: string;
  category: string;
  groupPeriod: string;
  summary: string;
}

export interface AcademicReferenceEntry {
  id: string;
  subject:
    | 'Mathematics'
    | 'Physics'
    | 'Chemistry'
    | 'Biology'
    | 'Geography'
    | 'History'
    | 'Computer Science';
  title: string;
  keywords: string[];
  formulaOrLaw: string;
  explanation: string;
  workedExample: string;
}

export interface AIComparisonEntry {
  id: string;
  name: string;
  maker: string;
  keywords: string[];
  strengths: string;
  weaknesses: string[];
  travisAdvantage: string;
}

// Complete 118 IUPAC Periodic Table Elements (O(1) lookup offline in < 0.05s)
const RAW_ELEMENTS: Array<[number, string, string, string, string, string, string]> = [
  [1, 'H', 'Hydrogen', '1.008', 'Reactive Nonmetal', 'G1 · P1', 'Lightest element; 1 proton, 1 electron; fuels stars via fusion and forms water with oxygen.'],
  [2, 'He', 'Helium', '4.0026', 'Noble Gas', 'G18 · P1', 'Inert monatomic gas with full 1s² valence shell; used in cryogenics and MRI cooling.'],
  [3, 'Li', 'Lithium', '6.94', 'Alkali Metal', 'G1 · P2', 'Lightest solid metal; +1 oxidation state; core cathode/ion carrier in rechargeable batteries.'],
  [4, 'Be', 'Beryllium', '9.0122', 'Alkaline Earth Metal', 'G2 · P2', 'Stiff, lightweight metal transparent to X-rays; toxic dust; forms covalent-leaning Be²⁺ compounds.'],
  [5, 'B', 'Boron', '10.81', 'Metalloid', 'G13 · P2', 'Electron-deficient semiconductor used in borosilicate glass and fiberglass.'],
  [6, 'C', 'Carbon', '12.011', 'Reactive Nonmetal', 'G14 · P2', 'Tetravalent backbone of organic chemistry and life; forms diamond, graphite, graphene, CO₂.'],
  [7, 'N', 'Nitrogen', '14.007', 'Reactive Nonmetal', 'G15 · P2', 'Makes up ~78% of dry air as triple-bonded N₂; essential in amino acids, DNA, and fertilizers.'],
  [8, 'O', 'Oxygen', '15.999', 'Reactive Nonmetal', 'G16 · P2', 'Strongly electronegative (~3.44); ~21% of atmosphere; vital for cellular respiration and combustion.'],
  [9, 'F', 'Fluorine', '18.998', 'Halogen', 'G17 · P2', 'Most electronegative element (3.98); highly reactive pale yellow diatomic gas F₂.'],
  [10, 'Ne', 'Neon', '20.180', 'Noble Gas', 'G18 · P2', 'Inert gas with full octet (2s²2p⁶); glows bright reddish-orange in high-voltage discharge tubes.'],
  [11, 'Na', 'Sodium', '22.990', 'Alkali Metal', 'G1 · P3', 'Soft reactive metal (+1); reacts vigorously with water; key electrolyte and component of NaCl.'],
  [12, 'Mg', 'Magnesium', '24.305', 'Alkaline Earth Metal', 'G2 · P3', 'Light structural metal (+2); central ion in chlorophyll enabling photosynthesis.'],
  [13, 'Al', 'Aluminum', '26.982', 'Post-Transition Metal', 'G13 · P3', 'Most abundant crustal metal (+3); lightweight and corrosion-resistant via thin Al₂O₃ passivation layer.'],
  [14, 'Si', 'Silicon', '28.085', 'Metalloid', 'G14 · P3', 'Tetravalent semiconductor powering microchips and solar cells; major component of silicate rocks.'],
  [15, 'P', 'Phosphorus', '30.974', 'Reactive Nonmetal', 'G15 · P3', 'Exists as white/red/black allotropes; backbone of DNA, RNA, cell membranes, and ATP energy.'],
  [16, 'S', 'Sulfur', '32.06', 'Reactive Nonmetal', 'G16 · P3', 'Yellow solid forming S₈ rings; essential in proteins (cysteine/methionine) and sulfuric acid (H₂SO₄).'],
  [17, 'Cl', 'Chlorine', '35.45', 'Halogen', 'G17 · P3', 'Greenish-yellow oxidizing gas (−1 common state); used in water disinfection, PVC, and table salt.'],
  [18, 'Ar', 'Argon', '39.948', 'Noble Gas', 'G18 · P3', 'Third most abundant atmospheric gas (~0.93%); inert shielding gas for welding and incandescent bulbs.'],
  [19, 'K', 'Potassium', '39.098', 'Alkali Metal', 'G1 · P4', 'Highly reactive soft metal (+1); essential intracellular nerve-impulse electrolyte.'],
  [20, 'Ca', 'Calcium', '40.078', 'Alkaline Earth Metal', 'G2 · P4', 'Essential (+2) mineral for bones, teeth, muscle contraction, and limestone/cement (CaCO₃).'],
  [21, 'Sc', 'Scandium', '44.956', 'Transition Metal', 'G3 · P4', 'Lightweight silvery transition metal used in high-strength aerospace aluminum alloys.'],
  [22, 'Ti', 'Titanium', '47.867', 'Transition Metal', 'G4 · P4', 'High strength-to-weight ratio, biocompatible, and corrosion-resistant metal for aerospace & implants.'],
  [23, 'V', 'Vanadium', '50.942', 'Transition Metal', 'G5 · P4', 'Hard transition metal added to high-strength structural and tool steels.'],
  [24, 'Cr', 'Chromium', '51.996', 'Transition Metal', 'G6 · P4', 'Lustrous corrosion-resistant metal essential in stainless steel (≥10.5% Cr).'],
  [25, 'Mn', 'Manganese', '54.938', 'Transition Metal', 'G7 · P4', 'Key steel deoxidizer/hardener and cofactor in photosynthetic water splitting.'],
  [26, 'Fe', 'Iron', '55.845', 'Transition Metal', 'G8 · P4', 'Ferromagnetic metal (+2/+3); core of steelmaking, Earth’s core, and oxygen-carrying hemoglobin.'],
  [27, 'Co', 'Cobalt', '58.933', 'Transition Metal', 'G9 · P4', 'Ferromagnetic blue-pigment metal used in superalloys, lithium-ion cathodes, and Vitamin B₁₂.'],
  [28, 'Ni', 'Nickel', '58.693', 'Transition Metal', 'G10 · P4', 'Corrosion-resistant ferromagnetic metal used in stainless steel, coins, and battery cathodes.'],
  [29, 'Cu', 'Copper', '63.546', 'Transition Metal', 'G11 · P4', 'Reddish ductile metal with high electrical/thermal conductivity; forms bronze (Cu-Sn) and brass (Cu-Zn).'],
  [30, 'Zn', 'Zinc', '65.38', 'Transition Metal', 'G12 · P4', 'Bluish-white metal (+2) used to galvanize steel against rust and in brass alloys & enzymes.'],
  [31, 'Ga', 'Gallium', '69.723', 'Post-Transition Metal', 'G13 · P4', 'Melts near hand temperature (29.76 °C); used in GaAs/GaN LEDs and high-frequency semiconductors.'],
  [32, 'Ge', 'Germanium', '72.630', 'Metalloid', 'G14 · P4', 'Semiconductor used in fiber optics, infrared lenses, and early transistors.'],
  [33, 'As', 'Arsenic', '74.922', 'Metalloid', 'G15 · P4', 'Toxic pnictogen metalloid used in III-V semiconductors (GaAs) and lead alloys.'],
  [34, 'Se', 'Selenium', '78.971', 'Reactive Nonmetal', 'G16 · P4', 'Photoconductive chalcogen used in solar cells, glass decolorizing, and trace antioxidant enzymes.'],
  [35, 'Br', 'Bromine', '79.904', 'Halogen', 'G17 · P4', 'Only nonmetallic element that is a fuming reddish-brown liquid at room temperature.'],
  [36, 'Kr', 'Krypton', '83.798', 'Noble Gas', 'G18 · P4', 'Heavy inert gas used in high-speed photography flashes and specialized laser/lighting systems.'],
  [37, 'Rb', 'Rubidium', '85.468', 'Alkali Metal', 'G1 · P5', 'Very soft, pyrophoric alkali metal used in atomic clocks and laser cooling experiments.'],
  [38, 'Sr', 'Strontium', '87.62', 'Alkaline Earth Metal', 'G2 · P5', 'Reactive alkaline earth metal producing brilliant crimson flames in pyrotechnics.'],
  [39, 'Y', 'Yttrium', '88.906', 'Transition Metal', 'G3 · P5', 'Rare-earth transition metal used in YAG lasers, LED phosphors, and YBCO superconductors.'],
  [40, 'Zr', 'Zirconium', '91.224', 'Transition Metal', 'G4 · P5', 'Corrosion-resistant metal with low neutron absorption used in nuclear fuel cladding and zirconia ceramics.'],
  [41, 'Nb', 'Niobium', '92.906', 'Transition Metal', 'G5 · P5', 'Superconducting refractory metal used in MRI magnets, particle accelerators, and pipeline steels.'],
  [42, 'Mo', 'Molybdenum', '95.95', 'Transition Metal', 'G6 · P5', 'High-melting metal (2623 °C) strengthening alloys and vital to nitrogenase enzymes in plants.'],
  [43, 'Tc', 'Technetium', '98', 'Transition Metal', 'G7 · P5', 'Lightest exclusively radioactive element; Tc-99m is widely used in medical diagnostic imaging.'],
  [44, 'Ru', 'Ruthenium', '101.07', 'Transition Metal', 'G8 · P5', 'Platinum-group catalyst metal hardening electrical contacts and solar-dye complexes.'],
  [45, 'Rh', 'Rhodium', '102.91', 'Transition Metal', 'G9 · P5', 'Highly reflective, corrosion-proof platinum-group metal vital in automotive catalytic converters.'],
  [46, 'Pd', 'Palladium', '106.42', 'Transition Metal', 'G10 · P5', 'Absorbs up to 900× its volume in hydrogen; premier hydrogenation and catalytic converter catalyst.'],
  [47, 'Ag', 'Silver', '107.87', 'Transition Metal', 'G11 · P5', 'Highest electrical and thermal conductivity of any element; antimicrobial, jewelry, and contacts.'],
  [48, 'Cd', 'Cadmium', '112.41', 'Transition Metal', 'G12 · P5', 'Soft toxic metal historically used in NiCd batteries and CdTe thin-film solar cells.'],
  [49, 'In', 'Indium', '114.82', 'Post-Transition Metal', 'G13 · P5', 'Ultra-soft metal key to transparent indium-tin-oxide (ITO) touchscreens and flat displays.'],
  [50, 'Sn', 'Tin', '118.71', 'Post-Transition Metal', 'G14 · P5', 'Malleable metal used in lead-free electronics solder, tinplate cans, and bronze alloys.'],
  [51, 'Sb', 'Antimony', '121.76', 'Metalloid', 'G15 · P5', 'Brittle metalloid used in flame-retardant trioxides and lead-acid battery grid hardening.'],
  [52, 'Te', 'Tellurium', '127.60', 'Metalloid', 'G16 · P5', 'Rare metalloid used in CdTe solar panels and bismuth telluride thermoelectric coolers.'],
  [53, 'I', 'Iodine', '126.90', 'Halogen', 'G17 · P5', 'Dark violet solid that sublimes into purple vapor; essential for human thyroid hormones.'],
  [54, 'Xe', 'Xenon', '131.29', 'Noble Gas', 'G18 · P5', 'Dense noble gas used as propellant in spacecraft ion thrusters and high-intensity arc lamps.'],
  [55, 'Cs', 'Cesium', '132.91', 'Alkali Metal', 'G1 · P6', 'Extremely reactive gold-tinted liquid near room temperature (28.5 °C); defines the SI second via Cs-133 atomic clocks.'],
  [56, 'Ba', 'Barium', '137.33', 'Alkaline Earth Metal', 'G2 · P6', 'Heavy alkaline earth metal; insoluble BaSO₄ serves as medical X-ray contrast for GI imaging.'],
  [57, 'La', 'Lanthanum', '138.91', 'Lanthanide', 'La · P6', 'Prototypical rare-earth lanthanide used in high-refractive camera lenses and NiMH battery anodes.'],
  [58, 'Ce', 'Cerium', '140.12', 'Lanthanide', 'La · P6', 'Most abundant rare earth; CeO₂ polishes precision glass and boosts catalytic converters.'],
  [59, 'Pr', 'Praseodymium', '140.91', 'Lanthanide', 'La · P6', 'Rare-earth metal creating high-strength aircraft alloys and welder protective glass.'],
  [60, 'Nd', 'Neodymium', '144.24', 'Lanthanide', 'La · P6', 'Forms the world’s strongest permanent magnets (Nd₂Fe₁₄B) used in EV motors, speakers, and wind turbines.'],
  [61, 'Pm', 'Promethium', '145', 'Lanthanide', 'La · P6', 'Radioactive lanthanide used in miniature beta-voltaic nuclear batteries.'],
  [62, 'Sm', 'Samarium', '150.36', 'Lanthanide', 'La · P6', 'Used in high-temperature SmCo permanent magnets and nuclear reactor control rods.'],
  [63, 'Eu', 'Europium', '151.96', 'Lanthanide', 'La · P6', 'Most reactive lanthanide; produces red and blue phosphors in LEDs and euro banknote security ink.'],
  [64, 'Gd', 'Gadolinium', '157.25', 'Lanthanide', 'La · P6', 'Strongly paramagnetic rare earth with high neutron capture; core ingredient in MRI contrast agents.'],
  [65, 'Tb', 'Terbium', '158.93', 'Lanthanide', 'La · P6', 'Silvery lanthanide used in green display phosphors and solid-state acoustic transducers (Terfenol-D).'],
  [66, 'Dy', 'Dysprosium', '162.50', 'Lanthanide', 'La · P6', 'Added to neodymium magnets to keep them magnetic at high EV and wind-turbine temperatures.'],
  [67, 'Ho', 'Holmium', '164.93', 'Lanthanide', 'La · P6', 'Possesses the highest magnetic moment of any naturally occurring element; used in medical lasers.'],
  [68, 'Er', 'Erbium', '167.26', 'Lanthanide', 'La · P6', 'Doped into optical fibers (EDFA) to amplify long-haul internet signals directly in light form.'],
  [69, 'Tm', 'Thulium', '168.93', 'Lanthanide', 'La · P6', 'Rare lanthanide used in portable X-ray sources and precision surgical lasers.'],
  [70, 'Yb', 'Ytterbium', '173.05', 'Lanthanide', 'La · P6', 'Used in high-power industrial fiber lasers and ultra-precise optical lattice atomic clocks.'],
  [71, 'Lu', 'Lutetium', '174.97', 'Lanthanide', 'La · P6', 'Densest and hardest lanthanide; Lu-177 is used in targeted radionuclide cancer therapy.'],
  [72, 'Hf', 'Hafnium', '178.49', 'Transition Metal', 'G4 · P6', 'High-k dielectric oxide (HfO₂) critical in modern CPU gate transistors and plasma torch tips.'],
  [73, 'Ta', 'Tantalum', '180.95', 'Transition Metal', 'G5 · P6', 'Ultra-corrosion-resistant refractory metal used in compact electronic capacitors and surgical implants.'],
  [74, 'W', 'Tungsten', '183.84', 'Transition Metal', 'G6 · P6', 'Highest melting point of all pure metals (3422 °C); used in filaments, TIG electrodes, and tungsten carbide drills.'],
  [75, 'Re', 'Rhenium', '186.21', 'Transition Metal', 'G7 · P6', 'Ultra-rare refractory metal strengthening single-crystal jet-engine turbine blades.'],
  [76, 'Os', 'Osmium', '190.23', 'Transition Metal', 'G8 · P6', 'Densest naturally occurring element (~22.59 g/cm³); hard platinum-group metal.'],
  [77, 'Ir', 'Iridium', '192.22', 'Transition Metal', 'G9 · P6', 'Most corrosion-resistant metal known; global K-Pg geological spike marks the Chicxulub asteroid impact.'],
  [78, 'Pt', 'Platinum', '195.08', 'Transition Metal', 'G10 · P6', 'Unreactive precious metal catalyst for fuel cells, catalytic converters, and chemotherapy (cisplatin).'],
  [79, 'Au', 'Gold', '196.97', 'Transition Metal', 'G11 · P6', 'Malleable, oxidation-proof precious metal prized in electronics bonding, jewelry, and monetary reserves.'],
  [80, 'Hg', 'Mercury', '200.59', 'Transition Metal', 'G12 · P6', 'Only metal that is liquid at standard room temperature (melts at −38.8 °C); dense and toxic.'],
  [81, 'Tl', 'Thallium', '204.38', 'Post-Transition Metal', 'G13 · P6', 'Soft heavy metal; highly toxic; used in specialized infrared optical crystals and cardiac stress imaging.'],
  [82, 'Pb', 'Lead', '207.2', 'Post-Transition Metal', 'G14 · P6', 'Dense malleable metal used in radiation shielding, ballast, and lead-acid starter batteries.'],
  [83, 'Bi', 'Bismuth', '208.98', 'Post-Transition Metal', 'G15 · P6', 'Diamagnetic heavy metal with iridescent stepped crystals and low toxicity (used in bismuth subsalicylate).'],
  [84, 'Po', 'Polonium', '209', 'Post-Transition Metal', 'G16 · P6', 'Intensely alpha-radioactive chalcogen discovered by Marie and Pierre Curie in 1898.'],
  [85, 'At', 'Astatine', '210', 'Halogen', 'G17 · P6', 'Rarest naturally occurring element in Earth’s crust; short-lived radioactive halogen.'],
  [86, 'Rn', 'Radon', '222', 'Noble Gas', 'G18 · P6', 'Colorless radioactive noble gas formed by natural uranium/radium decay in soil and rock.'],
  [87, 'Fr', 'Francium', '223', 'Alkali Metal', 'G1 · P7', 'Extremely unstable radioactive alkali metal with a 22-minute longest half-life (Fr-223).'],
  [88, 'Ra', 'Radium', '226', 'Alkaline Earth Metal', 'G2 · P7', 'Luminous radioactive alkaline earth metal isolated from pitchblende by Marie & Pierre Curie.'],
  [89, 'Ac', 'Actinium', '227', 'Actinide', 'Ac · P7', 'Glows faint pale blue in darkness from intense Cherenkov/air ionization; Ac-225 is used in targeted alpha therapy.'],
  [90, 'Th', 'Thorium', '232.04', 'Actinide', 'Ac · P7', 'Weakly radioactive fertile actinide (~3× more abundant than uranium) explored for molten-salt nuclear reactors.'],
  [91, 'Pa', 'Protactinium', '231.04', 'Actinide', 'Ac · P7', 'Dense radioactive actinide between thorium and uranium in natural decay chains.'],
  [92, 'U', 'Uranium', '238.03', 'Actinide', 'Ac · P7', 'Heavy radioactive actinide; fissile isotope U-235 sustains nuclear power reactors and propulsion.'],
  [93, 'Np', 'Neptunium', '237', 'Actinide', 'Ac · P7', 'First synthetic transuranium actinide; precursor to Pu-238 for deep-space RTG power.'],
  [94, 'Pu', 'Plutonium', '244', 'Actinide', 'Ac · P7', 'Fissile transuranic element; Pu-238 powers NASA deep-space probes like Voyager and Perseverance.'],
  [95, 'Am', 'Americium', '243', 'Actinide', 'Ac · P7', 'Synthetic actinide whose Am-241 isotope serves in common household ionization smoke detectors.'],
  [96, 'Cm', 'Curium', '247', 'Actinide', 'Ac · P7', 'Intensely alpha-emitting actinide used in Mars rover Alpha Particle X-Ray Spectrometers.'],
  [97, 'Bk', 'Berkelium', '247', 'Actinide', 'Ac · P7', 'Synthetic transuranic metal produced in microgram/milligram batches to synthesize heavier elements.'],
  [98, 'Cf', 'Californium', '251', 'Actinide', 'Ac · P7', 'Cf-252 is a powerful portable neutron emitter used to start nuclear reactors and analyze coal/ore.'],
  [99, 'Es', 'Einsteinium', '252', 'Actinide', 'Ac · P7', 'Synthetic radioactive actinide named after Albert Einstein; glows blue from self-radiation.'],
  [100, 'Fm', 'Fermium', '257', 'Actinide', 'Ac · P7', 'Heaviest element producible by neutron bombardment of lighter nuclei.'],
  [101, 'Md', 'Mendelevium', '258', 'Actinide', 'Ac · P7', 'Synthetic actinide named in honor of periodic table creator Dmitri Mendeleev.'],
  [102, 'No', 'Nobelium', '259', 'Actinide', 'Ac · P7', 'Short-lived synthetic actinide favoring the +2 oxidation state in aqueous solution.'],
  [103, 'Lr', 'Lawrencium', '266', 'Actinide', 'Ac · P7', 'Final actinide element named after cyclotron inventor Ernest Lawrence.'],
  [104, 'Rf', 'Rutherfordium', '267', 'Transition Metal', 'G4 · P7', 'First transactinide superheavy element named after Ernest Rutherford.'],
  [105, 'Db', 'Dubnium', '268', 'Transition Metal', 'G5 · P7', 'Synthetic superheavy Group 5 element named after Dubna research institute.'],
  [106, 'Sg', 'Seaborgium', '269', 'Transition Metal', 'G6 · P7', 'Superheavy Group 6 element named after Glenn T. Seaborg.'],
  [107, 'Bh', 'Bohrium', '270', 'Transition Metal', 'G7 · P7', 'Synthetic Group 7 element named after quantum pioneer Niels Bohr.'],
  [108, 'Hs', 'Hassium', '277', 'Transition Metal', 'G8 · P7', 'Superheavy Group 8 metal chemically analogous to osmium.'],
  [109, 'Mt', 'Meitnerium', '278', 'Unknown / Superheavy', 'G9 · P7', 'Synthetic superheavy element named after nuclear fission pioneer Lise Meitner.'],
  [110, 'Ds', 'Darmstadtium', '281', 'Unknown / Superheavy', 'G10 · P7', 'Synthetic superheavy element produced via heavy-ion fusion at GSI Darmstadt.'],
  [111, 'Rg', 'Roentgenium', '282', 'Unknown / Superheavy', 'G11 · P7', 'Synthetic Group 11 superheavy element named after X-ray discoverer Wilhelm Röntgen.'],
  [112, 'Cn', 'Copernicium', '285', 'Transition Metal', 'G12 · P7', 'Superheavy Group 12 element exhibiting relativistic noble-gas-like volatility.'],
  [113, 'Nh', 'Nihonium', '286', 'Unknown / Superheavy', 'G13 · P7', 'First superheavy element discovered in Asia (RIKEN, Japan).'],
  [114, 'Fl', 'Flerovium', '289', 'Unknown / Superheavy', 'G14 · P7', 'Superheavy Group 14 element near the predicted nuclear island of stability.'],
  [115, 'Mc', 'Moscovium', '290', 'Unknown / Superheavy', 'G15 · P7', 'Synthetic superheavy element synthesized via calcium-48 bombardment of americium-243.'],
  [116, 'Lv', 'Livermorium', '293', 'Unknown / Superheavy', 'G16 · P7', 'Short-lived superheavy Group 16 element decaying via alpha emission.'],
  [117, 'Ts', 'Tennessine', '294', 'Unknown / Superheavy', 'G17 · P7', 'Second-heaviest known element; predicted to exhibit metalloid properties rather than volatile halogen behavior.'],
  [118, 'Og', 'Oganesson', '294', 'Unknown / Superheavy', 'G18 · P7', 'Heaviest known IUPAC element (Z = 118); relativistic effects blur its Group 18 inertness.'],
];

export const PERIODIC_ELEMENTS: PeriodicElement[] = RAW_ELEMENTS.map(
  ([number, symbol, name, mass, category, groupPeriod, summary]) => ({
    number,
    symbol,
    name,
    mass,
    category,
    groupPeriod,
    summary,
  })
);

export const ELEMENT_BY_NAME = new Map<string, PeriodicElement>();
export const ELEMENT_BY_SYMBOL = new Map<string, PeriodicElement>();
export const ELEMENT_BY_NUMBER = new Map<number, PeriodicElement>();

for (const el of PERIODIC_ELEMENTS) {
  ELEMENT_BY_NAME.set(el.name.toLowerCase(), el);
  ELEMENT_BY_SYMBOL.set(el.symbol.toLowerCase(), el);
  ELEMENT_BY_NUMBER.set(el.number, el);
}
// Common British spelling alias
const alu = ELEMENT_BY_NAME.get('aluminum');
if (alu) ELEMENT_BY_NAME.set('aluminium', alu);
const sul = ELEMENT_BY_NAME.get('sulfur');
if (sul) ELEMENT_BY_NAME.set('sulphur', sul);
const ces = ELEMENT_BY_NAME.get('cesium');
if (ces) ELEMENT_BY_NAME.set('caesium', ces);

export const ACADEMIC_REFERENCES: AcademicReferenceEntry[] = [
  // MATHEMATICS
  {
    id: 'math-algebra-quadratic',
    subject: 'Mathematics',
    title: 'Quadratic Equations, Discriminant & Factoring',
    keywords: ['quadratic', 'discriminant', 'roots', 'parabola', 'factor', 'ax^2', 'algebra', 'vertex'],
    formulaOrLaw: 'x = (-b ± √(b² - 4ac)) / (2a)   |   Discriminant Δ = b² - 4ac',
    explanation:
      'For ax² + bx + c = 0 (a ≠ 0): Δ > 0 gives two distinct real roots, Δ = 0 gives one repeated root, and Δ < 0 gives two complex conjugate roots. The vertex lies at x = -b/(2a).',
    workedExample:
      'Solve 2x² - 5x - 3 = 0: a=2, b=-5, c=-3 -> Δ = (-5)² - 4(2)(-3) = 25 + 24 = 49. Thus x = (5 ± √49)/4 -> x₁ = 12/4 = 3, x₂ = -2/4 = -0.5.',
  },
  {
    id: 'math-trig-identities',
    subject: 'Mathematics',
    title: 'Trigonometry, SOH-CAH-TOA & Key Identities',
    keywords: ['trigonometry', 'trig', 'sine', 'cosine', 'tangent', 'sohcahtoa', 'unit circle', 'law of sines', 'law of cosines', 'radian'],
    formulaOrLaw:
      'sin²θ + cos²θ = 1   |   tanθ = sinθ/cosθ   |   c² = a² + b² - 2ab·cos(C)   |   a/sinA = b/sinB = c/sinC',
    explanation:
      'In a right triangle: sinθ = Opposite/Hypotenuse, cosθ = Adjacent/Hypotenuse, tanθ = Opposite/Adjacent. Convert degrees to radians via rad = deg × (π/180).',
    workedExample:
      'Find hypotenuse if θ = 30° and opposite side = 7 m: sin(30°) = 7/h -> 0.5 = 7/h -> h = 14 m.',
  },
  {
    id: 'math-logs-exponents',
    subject: 'Mathematics',
    title: 'Logarithm & Exponent Laws',
    keywords: ['logarithm', 'log', 'ln', 'exponent', 'power rule', 'exponential growth', 'change of base'],
    formulaOrLaw:
      'aᵐ·aⁿ = aᵐ⁺ⁿ   |   log_b(xy) = log_b(x) + log_b(y)   |   log_b(xᵏ) = k·log_b(x)   |   log_b(x) = ln(x)/ln(b)',
    explanation:
      'Logarithms are inverses of exponentials: bʸ = x ⇔ y = log_b(x). Natural log ln(x) uses base e ≈ 2.71828.',
    workedExample:
      'Solve 2ˣ = 32: log₂(32) = 5 because 2⁵ = 32. For 3ˣ = 20: x = ln(20)/ln(3) ≈ 2.7268.',
  },
  {
    id: 'math-calculus-rules',
    subject: 'Mathematics',
    title: 'Calculus: Differentiation & Integration Rules',
    keywords: ['calculus', 'derivative', 'differentiate', 'integral', 'integrate', 'chain rule', 'product rule', 'quotient rule', 'limit'],
    formulaOrLaw:
      'd/dx(xⁿ) = n·xⁿ⁻¹   |   Product: (fg)′ = f′g + fg′   |   Chain: d/dx f(g(x)) = f′(g(x))·g′(x)   |   ∫xⁿ dx = xⁿ⁺¹/(n+1) + C (n≠-1)',
    explanation:
      'Derivatives find instantaneous rates of change and maxima/minima (where f′(x)=0). Definite integrals ∫ₐᵇ f(x)dx compute signed area via F(b) − F(a).',
    workedExample:
      'Differentiate y = (3x² + 1)⁴: By Chain Rule, dy/dx = 4(3x² + 1)³ · 6x = 24x(3x² + 1)³.',
  },
  {
    id: 'math-linear-matrices',
    subject: 'Mathematics',
    title: 'Vectors, Matrices & Slope / Distance',
    keywords: ['matrix', 'determinant', 'vector', 'dot product', 'slope', 'linear equation', 'distance formula', 'midpoint'],
    formulaOrLaw:
      'Slope m = (y₂-y₁)/(x₂-x₁)   |   Distance d = √((x₂-x₁)² + (y₂-y₁)²)   |   det([[a,b],[c,d]]) = ad - bc',
    explanation:
      'A 2×2 matrix is invertible iff ad − bc ≠ 0. Dot product a·b = |a||b|cosθ = a₁b₁ + a₂b₂ (+ a₃b₃); orthogonal vectors have dot product 0.',
    workedExample:
      'Find distance between (1, 2) and (4, 6): d = √((4-1)² + (6-2)²) = √(9 + 16) = √25 = 5.',
  },

  // PHYSICS
  {
    id: 'phys-kinematics',
    subject: 'Physics',
    title: 'Kinematics (SUVAT Equations of Uniform Acceleration)',
    keywords: ['kinematics', 'suvat', 'velocity', 'acceleration', 'displacement', 'projectile', 'free fall', 'motion'],
    formulaOrLaw:
      'v = u + at   |   s = ut + ½at²   |   v² = u² + 2as   |   s = ½(u + v)t',
    explanation:
      'Applies to motion with constant acceleration a (e.g., Earth free fall g ≈ 9.81 m/s² downward), where u = initial velocity, v = final velocity, s = displacement, t = time.',
    workedExample:
      'A ball is dropped from rest (u=0) for t=3 s (g=9.8 m/s²): distance s = ½(9.8)(3)² = 44.1 m; speed v = 0 + 9.8(3) = 29.4 m/s.',
  },
  {
    id: 'phys-energy-momentum',
    subject: 'Physics',
    title: 'Work, Kinetic/Potential Energy, Power & Momentum',
    keywords: ['kinetic energy', 'potential energy', 'work', 'power', 'momentum', 'impulse', 'conservation of energy', 'collision'],
    formulaOrLaw:
      'W = F·d·cosθ   |   KE = ½mv²   |   PE = mgh   |   P = W/t = F·v   |   p = mv   |   Impulse J = FΔt = Δp',
    explanation:
      'Total mechanical energy (KE + PE) is conserved when only conservative forces act. Total linear momentum is conserved in all isolated collisions.',
    workedExample:
      'A 2 kg mass moves at 5 m/s: KE = ½(2)(5²) = 25 J. Momentum p = 2 × 5 = 10 kg·m/s.',
  },
  {
    id: 'phys-waves-optics',
    subject: 'Physics',
    title: 'Waves, Sound, Optics & Snell’s Law',
    keywords: ['wave', 'wavelength', 'frequency', 'optics', 'snell', 'refraction', 'diffraction', 'doppler', 'lens', 'mirror'],
    formulaOrLaw:
      'v = fλ   |   f = 1/T   |   n₁sinθ₁ = n₂sinθ₂ (Snell)   |   1/f = 1/d_o + 1/d_i (Thin Lens)',
    explanation:
      'Wave speed v equals frequency f (Hz) times wavelength λ (m). Light bends toward the normal when entering a higher refractive index medium (n = c/v).',
    workedExample:
      'A sound wave (v = 343 m/s) has frequency 686 Hz: wavelength λ = v/f = 343/686 = 0.5 m.',
  },
  {
    id: 'phys-electromagnetism',
    subject: 'Physics',
    title: 'Electricity, Circuits, Coulomb & Faraday Laws',
    keywords: ['coulomb', 'electric field', 'kirchhoff', 'faraday', 'magnetism', 'magnetic', 'lorentz', 'capacitor', 'voltage', 'circuit', 'ohm'],
    formulaOrLaw:
      'V = IR   |   P = VI   |   F = k·q₁q₂/r² (k ≈ 8.99×10⁹)   |   Q = CV   |   ε = -N·dΦ_B/dt (Faraday)',
    explanation:
      'Kirchhoff’s Current Law: sum of currents into a junction equals zero. Kirchhoff’s Voltage Law: sum of voltages around any closed loop equals zero. Changing magnetic flux induces EMF (Faraday’s Law).',
    workedExample:
      'Two 6 Ω resistors in parallel across 12 V: 1/R_eq = 1/6 + 1/6 = 1/3 -> R_eq = 3 Ω. Total current I = 12/3 = 4 A.',
  },
  {
    id: 'phys-gravitation-orbits',
    subject: 'Physics',
    title: 'Newton’s Universal Gravitation & Orbital Motion',
    keywords: ['gravitation', 'kepler', 'orbital velocity', 'escape velocity', 'gravitational', 'universal gravitation'],
    formulaOrLaw:
      'F = G·m₁m₂/r² (G = 6.674×10⁻¹¹)   |   v_orbit = √(GM/r)   |   v_escape = √(2GM/r)',
    explanation:
      'Gravitational attraction follows an inverse-square law. Kepler’s Third Law states T² ∝ r³ for orbiting bodies.',
    workedExample:
      'Earth surface escape velocity: √(2 × 6.674×10⁻¹¹ × 5.972×10²⁴ / 6.371×10⁶) ≈ 11,186 m/s (11.2 km/s).',
  },

  // CHEMISTRY
  {
    id: 'chem-stoichiometry-gas',
    subject: 'Chemistry',
    title: 'Stoichiometry, Molarity & Ideal Gas Law',
    keywords: ['stoichiometry', 'ideal gas', 'pv=nrt', 'boyle', 'charles', 'molarity', 'mole', 'molar mass', 'avogadro'],
    formulaOrLaw:
      'n = m / M   |   Molarity C = n / V(L)   |   PV = nRT (R = 8.314 J/mol·K or 0.08206 L·atm/mol·K)   |   P₁V₁/T₁ = P₂V₂/T₂',
    explanation:
      '1 mole = 6.022×10²³ particles. At STP (0 °C, 1 atm), 1 mole of an ideal gas occupies ~22.4 L. Remember Kelvin: T(K) = T(°C) + 273.15.',
    workedExample:
      'How many moles in 36 g of H₂O (M = 18 g/mol)? n = 36 / 18 = 2.0 mol.',
  },
  {
    id: 'chem-acids-ph-redox',
    subject: 'Chemistry',
    title: 'Acids, Bases, pH, Le Chatelier & Redox (OIL RIG)',
    keywords: ['ph', 'poh', 'acid', 'base', 'titration', 'redox', 'oxidation', 'reduction', 'le chatelier', 'equilibrium', 'buffer'],
    formulaOrLaw:
      'pH = -log₁₀[H⁺]   |   pH + pOH = 14 (at 25 °C)   |   C₁V₁ = C₂V₂   |   OIL RIG: Oxidation Is Loss, Reduction Is Gain (of electrons)',
    explanation:
      'Strong acids (HCl, H₂SO₄, HNO₃) dissociate completely. Le Chatelier’s Principle states a system at equilibrium shifts to counteract applied stress (concentration, pressure, or temperature).',
    workedExample:
      'Find pH of 0.001 M HCl: [H⁺] = 10⁻³ M -> pH = -log₁₀(10⁻³) = 3.0.',
  },
  {
    id: 'chem-organic-groups',
    subject: 'Chemistry',
    title: 'Organic Chemistry Functional Groups & Alkanes/Alkenes',
    keywords: ['organic chemistry', 'alkane', 'alkene', 'alkyne', 'alcohol', 'carboxylic acid', 'ester', 'ketone', 'aldehyde', 'isomer', 'hydrocarbon'],
    formulaOrLaw:
      'Alkanes: CₙH₂ₙ₊₂   |   Alkenes: CₙH₂ₙ (C=C)   |   Alkynes: CₙH₂ₙ₋₂ (C≡C)   |   Alcohol: -OH   |   Carboxylic acid: -COOH',
    explanation:
      'Hydrocarbons with only single C–C bonds are saturated (alkanes); double/triple bonds are unsaturated. Esters (-COO-) form by condensation of an alcohol and a carboxylic acid.',
    workedExample:
      'Butane has 4 carbons (n=4). Formula for an alkane: C₄H₂(4)+2 = C₄H₁₀.',
  },

  // BIOLOGY
  {
    id: 'bio-cell-organelles',
    subject: 'Biology',
    title: 'Cell Structure, Prokaryotes vs Eukaryotes & Mitosis/Meiosis',
    keywords: ['cell', 'organelle', 'mitosis', 'meiosis', 'prokaryote', 'eukaryote', 'ribosome', 'nucleus', 'osmosis', 'diffusion'],
    formulaOrLaw:
      'Mitosis: 1 diploid (2n) -> 2 identical diploid cells (growth/repair)   |   Meiosis: 1 (2n) -> 4 genetically unique haploid (n) gametes',
    explanation:
      'Eukaryotes have membrane-bound nuclei and organelles (mitochondria for ATP, chloroplasts for photosynthesis, ER & Golgi for protein processing). Prokaryotes (bacteria) lack a membrane-bound nucleus. Osmosis is net water diffusion across a semipermeable membrane.',
    workedExample:
      'Human body cells have 2n = 46 chromosomes. Mitosis produces cells with 46 chromosomes; meiosis produces sperm/egg gametes with n = 23.',
  },
  {
    id: 'bio-genetics-mendel',
    subject: 'Biology',
    title: 'Mendelian Genetics, Punnett Squares & Evolution',
    keywords: ['mendel', 'allele', 'dominant', 'recessive', 'punnett', 'genotype', 'phenotype', 'evolution', 'natural selection', 'darwin', 'homozygous', 'heterozygous'],
    formulaOrLaw:
      'Monohybrid Cross (Aa × Aa): Genotype 1 AA : 2 Aa : 1 aa   |   Phenotype 3 Dominant : 1 Recessive',
    explanation:
      'A genotype is the allele combination (e.g., Aa); phenotype is the observable trait. Natural selection favors heritable traits that increase survival and reproductive fitness in a given environment.',
    workedExample:
      'Crossing two heterozygous tall pea plants (Tt × Tt) gives 75% tall (1 TT + 2 Tt) and 25% short (1 tt) offspring.',
  },
  {
    id: 'bio-human-physiology',
    subject: 'Biology',
    title: 'Human Organ Systems & Homeostasis',
    keywords: ['circulatory', 'respiratory', 'nervous system', 'neuron', 'synapse', 'kidney', 'nephron', 'insulin', 'homeostasis', 'blood', 'enzyme'],
    formulaOrLaw:
      'Double Circulation: Right ventricle -> Lungs (O₂ pickup) -> Left atrium/ventricle -> Body tissues',
    explanation:
      'Homeostasis maintains internal stability (temperature ~37 °C, blood glucose via insulin/glucagon, osmoregulation via kidney nephrons) using negative feedback loops. Enzymes are biological catalysts whose activity peaks at optimal temperature and pH.',
    workedExample:
      'When blood glucose rises after a meal, pancreatic beta cells secrete insulin, signaling liver and muscle cells to absorb glucose and store glycogen.',
  },

  // GEOGRAPHY
  {
    id: 'geo-plate-tectonics',
    subject: 'Geography',
    title: 'Plate Tectonics, Rock Cycle & Earthquakes',
    keywords: ['plate tectonics', 'earthquake', 'volcano', 'subduction', 'divergent', 'convergent', 'transform', 'rock cycle', 'igneous', 'sedimentary', 'metamorphic'],
    formulaOrLaw:
      'Divergent (plates pull apart) · Convergent (collide/subduct) · Transform (slide past)',
    explanation:
      'Earth’s lithosphere floats on convection currents in the asthenosphere. Igneous rock forms from cooled magma/lava; sedimentary from compacted sediments; metamorphic from heat and pressure transformation.',
    workedExample:
      'The East African Rift System is an active divergent continental plate boundary splitting the Somali and Nubian plates, creating rift valleys and volcanoes like Mount Kilimanjaro.',
  },
  {
    id: 'geo-climate-rivers',
    subject: 'Geography',
    title: 'Weathering, Erosion, Rivers & Atmospheric Circulation',
    keywords: ['weathering', 'erosion', 'meander', 'delta', 'oxbow', 'climate', 'monsoon', 'latitude', 'longitude', 'koppen', 'greenhouse'],
    formulaOrLaw:
      'Latitude (0° Equator to ±90° Poles) · Longitude (0° Prime Meridian to ±180°)',
    explanation:
      'Solar heating drives Hadley, Ferrel, and Polar atmospheric cells plus the Coriolis effect. Rivers shape valleys via upper-course vertical erosion (waterfalls/V-valleys) and lower-course lateral deposition (meanders, floodplains, deltas).',
    workedExample:
      'An oxbow lake forms when a river erodes the outer neck of a curved meander until it cuts through during high flow, isolating the old loop.',
  },

  // HISTORY
  {
    id: 'hist-ancient-trade',
    subject: 'History',
    title: 'Ancient Civilizations & Global Trade Networks',
    keywords: ['mesopotamia', 'ancient egypt', 'silk road', 'trans-saharan', 'swahili', 'aksum', 'great zimbabwe', 'rome', 'greece', 'mali', 'mansa musa'],
    formulaOrLaw:
      'Nile & Tigris/Euphrates (~3500 BCE) -> Classical Mediterranean -> Silk Road & Indian Ocean / Swahili Trade',
    explanation:
      'River valleys enabled surplus agriculture, writing (cuneiform, hieroglyphics), and early states. Later trade networks—Silk Road, Trans-Saharan gold-salt routes (Ghana, Mali, Songhai), and Swahili Coast monsoon trade (Kilwa, Mombasa, Zanzibar)—linked Africa, Asia, and Europe.',
    workedExample:
      'By 1324, Mali’s Mansa Musa controlled key Trans-Saharan gold trade routes centered on Timbuktu as a major hub of Islamic scholarship.',
  },
  {
    id: 'hist-modern-decolonization',
    subject: 'History',
    title: 'Industrialization, World Wars & Decolonization',
    keywords: ['industrial revolution', 'scramble for africa', 'berlin conference', 'decolonization', 'independence', 'nyerere', 'nkrumah', 'mandela', 'cold war', 'united nations'],
    formulaOrLaw:
      'Berlin Conference (1884–85) -> WWI (1914–18) -> WWII (1939–45) -> African & Asian Independence Wave (1947–1994)',
    explanation:
      'Industrialization drove European imperial expansion (including the 1884–85 Berlin Conference partitioning Africa). After WWII weakened colonial empires, nationalist movements led by figures like Kwame Nkrumah (Ghana, 1957), Julius Nyerere (Tanganyika/Tanzania, 1961/1964), Jomo Kenyatta (Kenya, 1963), and Nelson Mandela achieved sovereignty.',
    workedExample:
      'Tanganyika gained independence in December 1961 under Julius Nyerere and united with Zanzibar in April 1964 to form Tanzania.',
  },

  // COMPUTER SCIENCE
  {
    id: 'cs-data-structures',
    subject: 'Computer Science',
    title: 'Data Structures, Sorting & Search Algorithms',
    keywords: ['data structure', 'array', 'linked list', 'stack', 'queue', 'binary tree', 'bst', 'hash map', 'graph', 'bfs', 'dfs', 'dijkstra', 'recursion'],
    formulaOrLaw:
      'Stack: LIFO   |   Queue: FIFO   |   Binary Search: O(log n)   |   Hash Table lookup: O(1) avg   |   MergeSort: O(n log n)',
    explanation:
      'Use arrays/hash maps for O(1) random/keyed access, stacks for recursion/undo, queues for BFS level traversal, and balanced BSTs/heaps for ordered queries.',
    workedExample:
      'Binary search on 1,024 sorted items finds any target in at most log₂(1024) = 10 comparisons (vs up to 1,024 in linear search).',
  },
  {
    id: 'cs-os-databases-osi',
    subject: 'Computer Science',
    title: 'Operating Systems, ACID Databases & OSI 7-Layer Model',
    keywords: ['operating system', 'process', 'thread', 'deadlock', 'virtual memory', 'acid', 'normalization', 'osi model', 'boolean', 'logic gate'],
    formulaOrLaw:
      'OSI Layers (1->7): Physical, Data Link, Network, Transport, Session, Presentation, Application   |   ACID: Atomicity, Consistency, Isolation, Durability',
    explanation:
      'Processes have isolated address spaces while threads share heap memory inside a process. Deadlock requires mutual exclusion, hold-and-wait, no preemption, and circular wait.',
    workedExample:
      'In SQL databases, wrapping a bank transfer (debit A, credit B) inside a transaction enforces Atomicity: either both succeed or both roll back.',
  },
];

// Sovereign Countries & Capitals Reference (all UN member/observer states)
export const ALL_COUNTRY_CAPITALS: Record<string, string> = {
  afghanistan: 'Kabul',
  albania: 'Tirana',
  algeria: 'Algiers',
  andorra: 'Andorra la Vella',
  angola: 'Luanda',
  'antigua and barbuda': "Saint John's",
  argentina: 'Buenos Aires',
  armenia: 'Yerevan',
  australia: 'Canberra',
  austria: 'Vienna',
  azerbaijan: 'Baku',
  bahamas: 'Nassau',
  bahrain: 'Manama',
  bangladesh: 'Dhaka',
  barbados: 'Bridgetown',
  belarus: 'Minsk',
  belgium: 'Brussels',
  belize: 'Belmopan',
  benin: 'Porto-Novo',
  bhutan: 'Thimphu',
  bolivia: 'Sucre (constitutional) & La Paz (seat of government)',
  'bosnia and herzegovina': 'Sarajevo',
  botswana: 'Gaborone',
  brazil: 'Brasília',
  brunei: 'Bandar Seri Begawan',
  bulgaria: 'Sofia',
  'burkina faso': 'Ouagadougou',
  burundi: 'Gitega (political) & Bujumbura (economic)',
  'cabo verde': 'Praia',
  'cape verde': 'Praia',
  cambodia: 'Phnom Penh',
  cameroon: 'Yaoundé',
  canada: 'Ottawa',
  'central african republic': 'Bangui',
  chad: "N'Djamena",
  chile: 'Santiago',
  china: 'Beijing',
  colombia: 'Bogotá',
  comoros: 'Moroni',
  'republic of the congo': 'Brazzaville',
  'democratic republic of the congo': 'Kinshasa',
  'dr congo': 'Kinshasa',
  drc: 'Kinshasa',
  'costa rica': 'San José',
  "cote d'ivoire": 'Yamoussoukro (official) & Abidjan (economic)',
  'ivory coast': 'Yamoussoukro',
  croatia: 'Zagreb',
  cuba: 'Havana',
  cyprus: 'Nicosia',
  'czech republic': 'Prague',
  czechia: 'Prague',
  denmark: 'Copenhagen',
  djibouti: 'Djibouti',
  dominica: 'Roseau',
  'dominican republic': 'Santo Domingo',
  ecuador: 'Quito',
  egypt: 'Cairo',
  'el salvador': 'San Salvador',
  'equatorial guinea': 'Malabo',
  eritrea: 'Asmara',
  estonia: 'Tallinn',
  eswatini: 'Mbabane (administrative) & Lobamba (royal/legislative)',
  ethiopia: 'Addis Ababa',
  fiji: 'Suva',
  finland: 'Helsinki',
  france: 'Paris',
  gabon: 'Libreville',
  gambia: 'Banjul',
  georgia: 'Tbilisi',
  germany: 'Berlin',
  ghana: 'Accra',
  greece: 'Athens',
  grenada: "Saint George's",
  guatemala: 'Guatemala City',
  guinea: 'Conakry',
  'guinea-bissau': 'Bissau',
  guyana: 'Georgetown',
  haiti: 'Port-au-Prince',
  honduras: 'Tegucigalpa',
  hungary: 'Budapest',
  iceland: 'Reykjavík',
  india: 'New Delhi',
  indonesia: 'Jakarta',
  iran: 'Tehran',
  iraq: 'Baghdad',
  ireland: 'Dublin',
  israel: 'Jerusalem',
  italy: 'Rome',
  jamaica: 'Kingston',
  japan: 'Tokyo',
  jordan: 'Amman',
  kazakhstan: 'Astana',
  kenya: 'Nairobi',
  kiribati: 'South Tarawa',
  'north korea': 'Pyongyang',
  'south korea': 'Seoul',
  kuwait: 'Kuwait City',
  kyrgyzstan: 'Bishkek',
  laos: 'Vientiane',
  latvia: 'Riga',
  lebanon: 'Beirut',
  lesotho: 'Maseru',
  liberia: 'Monrovia',
  libya: 'Tripoli',
  liechtenstein: 'Vaduz',
  lithuania: 'Vilnius',
  luxembourg: 'Luxembourg City',
  madagascar: 'Antananarivo',
  malawi: 'Lilongwe',
  malaysia: 'Kuala Lumpur (official) & Putrajaya (administrative)',
  maldives: 'Malé',
  mali: 'Bamako',
  malta: 'Valletta',
  'marshall islands': 'Majuro',
  mauritania: 'Nouakchott',
  mauritius: 'Port Louis',
  mexico: 'Mexico City',
  micronesia: 'Palikir',
  moldova: 'Chișinău',
  monaco: 'Monaco',
  mongolia: 'Ulaanbaatar',
  montenegro: 'Podgorica',
  morocco: 'Rabat',
  mozambique: 'Maputo',
  myanmar: 'Naypyidaw',
  namibia: 'Windhoek',
  nauru: 'Yaren (de facto)',
  nepal: 'Kathmandu',
  netherlands: 'Amsterdam (constitutional) & The Hague (seat of government)',
  'new zealand': 'Wellington',
  nicaragua: 'Managua',
  niger: 'Niamey',
  nigeria: 'Abuja',
  'north macedonia': 'Skopje',
  norway: 'Oslo',
  oman: 'Muscat',
  pakistan: 'Islamabad',
  palau: 'Ngerulmud',
  palestine: 'East Jerusalem / Ramallah (administrative)',
  panama: 'Panama City',
  'papua new guinea': 'Port Moresby',
  paraguay: 'Asunción',
  peru: 'Lima',
  philippines: 'Manila',
  poland: 'Warsaw',
  portugal: 'Lisbon',
  qatar: 'Doha',
  romania: 'Bucharest',
  russia: 'Moscow',
  rwanda: 'Kigali',
  'saint kitts and nevis': 'Basseterre',
  'saint lucia': 'Castries',
  'saint vincent and the grenadines': 'Kingstown',
  samoa: 'Apia',
  'san marino': 'San Marino',
  'sao tome and principe': 'São Tomé',
  'saudi arabia': 'Riyadh',
  senegal: 'Dakar',
  serbia: 'Belgrade',
  seychelles: 'Victoria',
  'sierra leone': 'Freetown',
  singapore: 'Singapore',
  slovakia: 'Bratislava',
  slovenia: 'Ljubljana',
  'solomon islands': 'Honiara',
  somalia: 'Mogadishu',
  'south africa': 'Pretoria (executive), Cape Town (legislative), Bloemfontein (judicial)',
  'south sudan': 'Juba',
  spain: 'Madrid',
  'sri lanka': 'Sri Jayawardenepura Kotte (official) & Colombo (commercial)',
  sudan: 'Khartoum',
  suriname: 'Paramaribo',
  sweden: 'Stockholm',
  switzerland: 'Bern',
  syria: 'Damascus',
  taiwan: 'Taipei',
  tajikistan: 'Dushanbe',
  tanzania: 'Dodoma (official capital) · Dar es Salaam (largest commercial hub)',
  thailand: 'Bangkok',
  'timor-leste': 'Dili',
  togo: 'Lomé',
  tonga: "Nuku'alofa",
  'trinidad and tobago': 'Port of Spain',
  tunisia: 'Tunis',
  turkey: 'Ankara',
  turkiye: 'Ankara',
  turkmenistan: 'Ashgabat',
  tuvalu: 'Funafuti',
  uganda: 'Kampala',
  ukraine: 'Kyiv',
  'united arab emirates': 'Abu Dhabi',
  uae: 'Abu Dhabi',
  'united kingdom': 'London',
  uk: 'London',
  england: 'London',
  'united states': 'Washington, D.C.',
  usa: 'Washington, D.C.',
  us: 'Washington, D.C.',
  america: 'Washington, D.C.',
  uruguay: 'Montevideo',
  uzbekistan: 'Tashkent',
  vanuatu: 'Port Vila',
  'vatican city': 'Vatican City',
  venezuela: 'Caracas',
  vietnam: 'Hanoi',
  yemen: "Sana'a",
  zambia: 'Lusaka',
  zimbabwe: 'Harare',
};

// Comparative AI Landscape & Weaknesses Knowledge Base
export const AI_COMPARISON_ENTRIES: AIComparisonEntry[] = [
  {
    id: 'ai-chatgpt',
    name: 'ChatGPT (GPT-4o / o1 / o3)',
    maker: 'OpenAI',
    keywords: ['chatgpt', 'openai', 'gpt', 'gpt-4', 'gpt4', 'o1', 'o3'],
    strengths: 'Broad general reasoning, coding versatility, and mature plugin/canvas workflows.',
    weaknesses: [
      'Zero offline capability — stops working the moment Wi-Fi or mobile data drops.',
      'Prone to confident hallucinations when ungrounded or asked about obscure local schools/people.',
      'Rate caps and paywalls on top reasoning models, plus cloud data residency concerns.',
      'No built-in real-time GPS tracker, live radar telemetry, or local field pack.',
    ],
    travisAdvantage: 'TRAVIS adds <0.1s Offline Core + on-device WebGPU neural fallback, Google Search grounding, Field Utility Pack, and Teach & Correct memory.',
  },
  {
    id: 'ai-claude',
    name: 'Claude (Sonnet / Opus / Haiku)',
    maker: 'Anthropic',
    keywords: ['claude', 'anthropic', 'sonnet', 'opus'],
    strengths: 'Nuanced long-form writing, large context windows, and clean code refactoring.',
    weaknesses: [
      '100% cloud-tethered with no offline or browser-local inference fallback.',
      'Can trigger overly cautious false-positive refusals on benign edge queries.',
      'Usage throttling during peak hours and lacks native live web/maps telemetry out of the box in offline/field settings.',
    ],
    travisAdvantage: 'TRAVIS combines instant offline academic/math solvers, permanent user corrections, and live satellite/radar tools.',
  },
  {
    id: 'ai-gemini',
    name: 'Google Gemini',
    maker: 'Google DeepMind',
    keywords: ['gemini', 'bard', 'deepmind', 'google ai'],
    strengths: 'Native multimodal comprehension (text, vision, audio, video), huge context windows, and native Google Search / Google Maps grounding.',
    weaknesses: [
      'Cloud Gemini models require an active internet connection.',
      'Standard web chat lacks customizable offline emergency packs, voice macro protocols, and device GPS rooms unless wrapped in an assistant like TRAVIS.',
    ],
    travisAdvantage: 'TRAVIS uses Gemini + Google Search grounding when online and switches seamlessly to local WebGPU + Offline Core when disconnected.',
  },
  {
    id: 'ai-siri-alexa',
    name: 'Siri & Alexa',
    maker: 'Apple / Amazon',
    keywords: ['siri', 'alexa', 'google assistant', 'apple intelligence'],
    strengths: 'Tight OS hardware triggers for alarms, calls, and smart-home switches.',
    weaknesses: [
      'Brittle intent matching — frequently falls back to "Here is what I found on the web" instead of answering complex academic, coding, or multi-step questions.',
      'Mostly useless without network connectivity; weak step-by-step STEM tutoring and no graphing calculator.',
      'Cannot teach permanent custom rules or inspect files/camera HUD deeply offline.',
    ],
    travisAdvantage: 'TRAVIS handles multi-action Voice Macros (like Study Mode), permanent corrections, offline math/science tutoring, and live camera HUD scans.',
  },
  {
    id: 'ai-grok',
    name: 'Grok',
    maker: 'xAI',
    keywords: ['grok', 'xai'],
    strengths: 'Real-time integration with X (Twitter) public discussions and fast conversational style.',
    weaknesses: [
      'Social feed grounding can amplify unverified X rumors or noisy commentary over authoritative sources.',
      'Strictly cloud-only; zero offline field tools or local neural execution.',
    ],
    travisAdvantage: 'TRAVIS pairs Google Search grounding with cited web links online and deterministic offline reference packs offline.',
  },
  {
    id: 'ai-deepseek-open',
    name: 'DeepSeek, Llama, Qwen & Mistral (Open Weights)',
    maker: 'DeepSeek / Meta / Alibaba / Mistral',
    keywords: ['deepseek', 'llama', 'qwen', 'mistral', 'open weights', 'open source ai'],
    strengths: 'Inspectable weights, strong math/coding benchmarks, and deployable locally (WebGPU/VRAM).',
    weaknesses: [
      'Raw models have no memory across resets, no live web search, no GPS/radar tools, and no deterministic exact arithmetic guarantee (small models still miscalculate math without tools).',
      'Large flagship checkpoints (70B–671B) demand expensive server GPUs rather than laptops/phones.',
    ],
    travisAdvantage: 'TRAVIS runs quantized Llama/Qwen/SmolLM2 right inside your browser AND backs them with exact deterministic calculators + Vault tutoring.',
  },
  {
    id: 'ai-copilot-perplexity',
    name: 'Microsoft Copilot & Perplexity',
    maker: 'Microsoft / Perplexity AI',
    keywords: ['copilot', 'perplexity', 'bing ai'],
    strengths: 'Copilot embeds inside Microsoft 365 apps; Perplexity excels at cited web-search summaries.',
    weaknesses: [
      'Completely reliant on internet servers — zero offline operation during travel or outages.',
      'Perplexity is search-first rather than a personal voice protocol/HUD/device tracker companion.',
    ],
    travisAdvantage: 'TRAVIS delivers Google-grounded online answers PLUS full offline academic, survival, and telemetry utilities.',
  },
];

export function formatAllAIsComparison(): string {
  const lines = [
    '**Fellow AI Systems — Strengths, Weaknesses & How TRAVIS Compares**\n',
    ...AI_COMPARISON_ENTRIES.map(
      (ai) =>
        `### ${ai.name} *(${ai.maker})*\n- **Strengths:** ${ai.strengths}\n- **Key Weaknesses:**\n${ai.weaknesses
          .map((w) => `  - ${w}`)
          .join('\n')}\n- **TRAVIS Edge:** ${ai.travisAdvantage}`
    ),
  ];
  return lines.join('\n\n');
}

export function findAcademicReferenceContext(query: string, maxItems = 3): string {
  const tokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
  if (tokens.length === 0) return '';

  const scored = ACADEMIC_REFERENCES.map((entry) => {
    const haystack = `${entry.subject} ${entry.title} ${entry.formulaOrLaw} ${entry.explanation}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (entry.keywords.some((k) => k === tok || k.includes(tok))) score += 3;
      else if (haystack.includes(tok)) score += 1.2;
    }
    return { entry, score };
  })
    .filter((x) => x.score >= 2.4)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxItems);

  if (scored.length === 0) return '';
  return scored
    .map(
      ({ entry }) =>
        `[Academic Ref · ${entry.subject} — ${entry.title}]\nFormula/Law: ${entry.formulaOrLaw}\nConcept: ${entry.explanation}\nWorked Example: ${entry.workedExample}`
    )
    .join('\n\n');
}
