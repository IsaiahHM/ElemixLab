(function () {
  window.ChemLab = window.ChemLab || {};

  function makeFormulaKey(composition) {
    return Object.keys(composition)
      .filter((k) => composition[k] > 0)
      .sort()
      .map((k) => `${k}:${composition[k]}`)
      .join('|');
  }

  const COMPOUNDS = [
    {
      id: 'water',
      name: 'Water',
      commonName: 'Dihydrogen Monoxide',
      formula: 'H₂O',
      composition: { H: 2, O: 1 },
      bondType: 'Polar Covalent',
      deltaEN: 1.24,
      geometry: 'Bent (104.5°)',
      bondAngle: '104.5°',
      polarity: 'Polar',
      state: 'Liquid at 25°C',
      boilingPoint: '100°C',
      bondExplanation:
        'Each Hydrogen atom shares 1 electron with Oxygen, forming two single polar covalent bonds (O–H). Because Oxygen (EN 3.44) pulls shared electrons much harder than Hydrogen (EN 2.20), Oxygen carries a partial negative charge (δ⁻) and each Hydrogen a partial positive charge (δ⁺).',
      structureExplanation:
        'Oxygen sits in Group 16 with 6 valence electrons. Two electrons bond with Hydrogen, leaving 2 lone pairs on Oxygen. Those lone pairs repel the O–H bonds more strongly than bonding pairs repel each other, squeezing the shape into a 104.5° bent angle instead of a straight line.',
      periodicInsight:
        'Oxygen (Period 2, Group 16) needs 2 electrons to reach Neon’s stable octet; each Hydrogen (Period 1, Group 1) needs 1 electron to reach Helium’s duet.',
      funFact:
        'Water’s bent polarity enables hydrogen bonding between molecules, making solid ice less dense than liquid water so ice floats!',
      structure: {
        nodes: [
          { sym: 'O', x: 0, y: -0.22, lonePairs: 2, delta: 'δ⁻' },
          { sym: 'H', x: -0.78, y: 0.44, delta: 'δ⁺' },
          { sym: 'H', x: 0.78, y: 0.44, delta: 'δ⁺' }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent']
        ],
        angleArc: { center: 0, a: 1, b: 2, label: '104.5°' }
      },
      transforms: [
        { label: 'Add 1 O → Hydrogen Peroxide (H₂O₂)', target: { H: 2, O: 2 } },
        { label: 'Swap O with S → Hydrogen Sulfide (H₂S)', target: { H: 2, S: 1 } },
        { label: 'Try 1 C + 2 O → Carbon Dioxide (CO₂)', target: { C: 1, O: 2 } }
      ]
    },
    {
      id: 'carbon-dioxide',
      name: 'Carbon Dioxide',
      commonName: 'Dry Ice (solid)',
      formula: 'CO₂',
      composition: { C: 1, O: 2 },
      bondType: 'Polar Covalent Bonds (Nonpolar Molecule)',
      deltaEN: 0.89,
      geometry: 'Linear (180°)',
      bondAngle: '180°',
      polarity: 'Nonpolar',
      state: 'Gas at 25°C',
      boilingPoint: '-78.5°C (sublimes)',
      bondExplanation:
        'Carbon forms two double covalent bonds (O=C=O) by sharing 2 pairs of electrons (4 shared electrons) with each Oxygen atom. Every atom completes a full 8-electron valence octet.',
      structureExplanation:
        'Carbon has 4 valence electrons and uses all 4 in bonding, leaving zero lone pairs on the central atom. The two electron regions repel equally to opposite sides, creating a rigid 180° linear geometry. Although each C=O bond is polar, the symmetrical opposite pulls cancel out, making CO₂ nonpolar overall.',
      periodicInsight:
        'Carbon (Group 14) needs 4 shared electrons, and each Oxygen (Group 16) needs 2 — a perfect 1:2 valence match via double bonds.',
      funFact:
        'Plants absorb CO₂ during photosynthesis to build sugars, and frozen CO₂ turns directly from solid to gas (“dry ice”) without melting.',
      structure: {
        nodes: [
          { sym: 'C', x: 0, y: 0 },
          { sym: 'O', x: -0.95, y: 0, lonePairs: 2, delta: 'δ⁻' },
          { sym: 'O', x: 0.95, y: 0, lonePairs: 2, delta: 'δ⁻' }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [0, 2, 2, 'covalent']
        ],
        angleArc: { center: 0, a: 1, b: 2, label: '180°' }
      },
      transforms: [
        { label: 'Remove 1 O → Carbon Monoxide (CO)', target: { C: 1, O: 1 } },
        { label: 'Swap C with S → Sulfur Dioxide (SO₂)', target: { S: 1, O: 2 } },
        { label: 'Swap C with Si → Silicon Dioxide (SiO₂)', target: { Si: 1, O: 2 } }
      ]
    },
    {
      id: 'oxygen-gas',
      name: 'Oxygen Gas',
      commonName: 'Dioxygen',
      formula: 'O₂',
      composition: { O: 2 },
      bondType: 'Nonpolar Covalent',
      deltaEN: 0.0,
      geometry: 'Linear (Diatomic)',
      bondAngle: '—',
      polarity: 'Nonpolar',
      state: 'Gas at 25°C',
      boilingPoint: '-183°C',
      bondExplanation:
        'Two identical Oxygen atoms share two pairs of electrons equally, forming a strong double covalent bond (O=O). Because both atoms have the exact same electronegativity (3.44), the electron cloud is shared symmetrically (ΔEN = 0).',
      structureExplanation:
        'Each Oxygen atom begins with 6 valence electrons and needs 2 more to fill its second energy shell. By sharing 2 electrons each, both achieve an 8-electron octet with 2 remaining lone pairs per atom.',
      periodicInsight:
        'Oxygen (Atomic #8, Group 16) is one of the 7 diatomic elements (H₂, N₂, O₂, F₂, Cl₂, Br₂, I₂) that naturally pair up in nature.',
      funFact:
        'Oxygen makes up roughly 21% of Earth’s atmosphere and is subtly paramagnetic — liquid oxygen actually clings between the poles of a strong magnet!',
      structure: {
        nodes: [
          { sym: 'O', x: -0.62, y: 0, lonePairs: 2 },
          { sym: 'O', x: 0.62, y: 0, lonePairs: 2 }
        ],
        bonds: [[0, 1, 2, 'covalent']]
      },
      transforms: [
        { label: 'Add 1 C → Carbon Dioxide (CO₂)', target: { C: 1, O: 2 } },
        { label: 'Add 1 O → Ozone (O₃)', target: { O: 3 } },
        { label: 'Add 2 H → Hydrogen Peroxide (H₂O₂)', target: { H: 2, O: 2 } }
      ]
    },
    {
      id: 'ozone',
      name: 'Ozone',
      commonName: 'Trioxygen',
      formula: 'O₃',
      composition: { O: 3 },
      bondType: 'Resonance Covalent',
      deltaEN: 0.0,
      geometry: 'Bent (116.8°)',
      bondAngle: '116.8°',
      polarity: 'Slightly Polar',
      state: 'Gas at 25°C',
      boilingPoint: '-112°C',
      bondExplanation:
        'Three Oxygen atoms are linked by delocalized resonance bonds — effectively a hybrid of one single bond and one double bond (bond order 1.5) shared evenly across both sides.',
      structureExplanation:
        'The central Oxygen has one lone pair and two bonding domains, bending the molecule to 116.8° and giving it a small net dipole moment despite being made of one element.',
      periodicInsight:
        'Ozone and O₂ are allotropes of Oxygen (Atomic #8): the same element arranged in different bonding structures with completely different properties.',
      funFact:
        'High in the stratosphere, the ozone layer absorbs over 97% of the Sun’s harmful ultraviolet (UV-B and UV-C) radiation.',
      structure: {
        nodes: [
          { sym: 'O', x: 0, y: -0.30, lonePairs: 1 },
          { sym: 'O', x: -0.82, y: 0.35, lonePairs: 2 },
          { sym: 'O', x: 0.82, y: 0.35, lonePairs: 3 }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [0, 2, 1, 'covalent']
        ],
        angleArc: { center: 0, a: 1, b: 2, label: '116.8°' }
      },
      transforms: [
        { label: 'Remove 1 O → Oxygen Gas (O₂)', target: { O: 2 } }
      ]
    },
    {
      id: 'hydrogen-gas',
      name: 'Hydrogen Gas',
      commonName: 'Dihydrogen',
      formula: 'H₂',
      composition: { H: 2 },
      bondType: 'Nonpolar Covalent',
      deltaEN: 0.0,
      geometry: 'Linear (Diatomic)',
      bondAngle: '—',
      polarity: 'Nonpolar',
      state: 'Gas at 25°C',
      boilingPoint: '-252.9°C',
      bondExplanation:
        'Two Hydrogen atoms share their single electrons equally in a single covalent bond (H–H), completing each atom’s first shell (2 electrons, matching Helium’s stable duet).',
      structureExplanation:
        'With only two protons and two shared electrons, H₂ is the smallest, lightest molecule in chemistry.',
      periodicInsight:
        'Hydrogen (Atomic #1) sits in Period 1, whose 1s orbital holds a maximum of 2 electrons — so Hydrogen follows the “duet rule” instead of the octet rule.',
      funFact:
        'Hydrogen is the primary fuel of stars and clean rocket propulsion, burning with Oxygen to produce pure water vapor.',
      structure: {
        nodes: [
          { sym: 'H', x: -0.58, y: 0 },
          { sym: 'H', x: 0.58, y: 0 }
        ],
        bonds: [[0, 1, 1, 'covalent']]
      },
      transforms: [
        { label: 'Add 1 O → Water (H₂O)', target: { H: 2, O: 1 } },
        { label: 'Add 1 S → Hydrogen Sulfide (H₂S)', target: { H: 2, S: 1 } }
      ]
    },
    {
      id: 'nitrogen-gas',
      name: 'Nitrogen Gas',
      commonName: 'Dinitrogen',
      formula: 'N₂',
      composition: { N: 2 },
      bondType: 'Nonpolar Covalent',
      deltaEN: 0.0,
      geometry: 'Linear (Diatomic)',
      bondAngle: '—',
      polarity: 'Nonpolar',
      state: 'Gas at 25°C',
      boilingPoint: '-195.8°C',
      bondExplanation:
        'Two Nitrogen atoms share three pairs of electrons (6 electrons total) to form an extraordinarily strong triple covalent bond (N≡N).',
      structureExplanation:
        'Each Nitrogen atom has 5 valence electrons and needs 3 more to finish its octet, leaving 1 lone pair on each outer end of the linear molecule.',
      periodicInsight:
        'Nitrogen (Atomic #7, Group 15) has 5 valence electrons; its triple bond energy (945 kJ/mol) is why atmospheric N₂ is remarkably unreactive.',
      funFact:
        '78% of every breath you take is N₂! Only lightning strikes, specialized soil bacteria, and industrial Haber reactors easily break its triple bond.',
      structure: {
        nodes: [
          { sym: 'N', x: -0.62, y: 0, lonePairs: 1 },
          { sym: 'N', x: 0.62, y: 0, lonePairs: 1 }
        ],
        bonds: [[0, 1, 3, 'covalent']]
      },
      transforms: [
        { label: 'Add 1 O → Nitrous Oxide (N₂O)', target: { N: 2, O: 1 } }
      ]
    },
    {
      id: 'hydrogen-peroxide',
      name: 'Hydrogen Peroxide',
      commonName: 'Peroxide Antiseptic',
      formula: 'H₂O₂',
      composition: { H: 2, O: 2 },
      bondType: 'Polar Covalent',
      deltaEN: 1.24,
      geometry: 'Bent / Skewed Chain',
      bondAngle: '94.8°',
      polarity: 'Polar',
      state: 'Liquid at 25°C',
      boilingPoint: '150.2°C',
      bondExplanation:
        'Two Oxygen atoms connect via a relatively weak single O–O peroxide bond, while each Oxygen also forms a polar single O–H bond with Hydrogen (H–O–O–H).',
      structureExplanation:
        'Because each Oxygen carries two lone pairs, the two O–H bonds twist out of the same plane into an open-book 3D shape.',
      periodicInsight:
        'Oxygen (Group 16) forms 2 single bonds each here. The weak single O–O bond is why H₂O₂ readily decomposes into Water (H₂O) and Oxygen gas (O₂).',
      funFact:
        'Dilute H₂O₂ foams when poured on a scrape because the catalase enzyme in blood rapidly splits it into water and oxygen bubbles!',
      structure: {
        nodes: [
          { sym: 'H', x: -1.05, y: 0.45 },
          { sym: 'O', x: -0.42, y: -0.15, lonePairs: 2 },
          { sym: 'O', x: 0.42, y: 0.15, lonePairs: 2 },
          { sym: 'H', x: 1.05, y: -0.45 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [1, 2, 1, 'covalent'],
          [2, 3, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Remove 1 O → Water (H₂O)', target: { H: 2, O: 1 } }
      ]
    },
    {
      id: 'carbon-monoxide',
      name: 'Carbon Monoxide',
      commonName: 'CO Gas',
      formula: 'CO',
      composition: { C: 1, O: 1 },
      bondType: 'Polar Covalent (Triple Bond)',
      deltaEN: 0.89,
      geometry: 'Linear (Diatomic)',
      bondAngle: '—',
      polarity: 'Slightly Polar',
      state: 'Gas at 25°C',
      boilingPoint: '-191.5°C',
      bondExplanation:
        'Carbon and Oxygen are locked together by a super-strong triple covalent bond (C≡O), where Oxygen contributes a coordinate (dative) electron pair so both atoms complete an octet.',
      structureExplanation:
        'The triple bond makes CO one of the strongest known chemical bonds (1,072 kJ/mol), with one lone pair left on Carbon and one on Oxygen.',
      periodicInsight:
        'Formed when Carbon (Group 14) burns with insufficient Oxygen (Group 16) to reach full CO₂ oxidation.',
      funFact:
        'CO is colorless and odorless, and binds to hemoglobin in red blood cells over 200 times more tightly than O₂ — which is why homes use CO detectors.',
      structure: {
        nodes: [
          { sym: 'C', x: -0.62, y: 0, lonePairs: 1 },
          { sym: 'O', x: 0.62, y: 0, lonePairs: 1 }
        ],
        bonds: [[0, 1, 3, 'covalent']]
      },
      transforms: [
        { label: 'Add 1 O → Carbon Dioxide (CO₂)', target: { C: 1, O: 2 } }
      ]
    },
    {
      id: 'methane',
      name: 'Methane',
      commonName: 'Natural Gas',
      formula: 'CH₄',
      composition: { C: 1, H: 4 },
      bondType: 'Nonpolar Covalent',
      deltaEN: 0.35,
      geometry: 'Tetrahedral (109.5°)',
      bondAngle: '109.5°',
      polarity: 'Nonpolar',
      state: 'Gas at 25°C',
      boilingPoint: '-161.5°C',
      bondExplanation:
        'Carbon shares one electron with each of four Hydrogen atoms, creating four equivalent single covalent C–H bonds. Because ΔEN is tiny (0.35), electrons are shared nearly equally.',
      structureExplanation:
        'Four identical electron bonding pairs around Carbon maximize their separation in 3D space by pointing toward the corners of a tetrahedron at 109.5° angles.',
      periodicInsight:
        'Carbon (Atomic #6, Group 14) has 4 valence electrons, giving it a bonding capacity (valency) of 4 — the foundation of all organic molecules.',
      funFact:
        'Methane is the simplest alkane hydrocarbon and forms liquid lakes on Saturn’s icy moon Titan!',
      structure: {
        nodes: [
          { sym: 'C', x: 0, y: 0 },
          { sym: 'H', x: 0, y: -0.92 },
          { sym: 'H', x: 0.88, y: 0.35 },
          { sym: 'H', x: -0.88, y: 0.35 },
          { sym: 'H', x: 0, y: 0.92 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [0, 4, 1, 'covalent']
        ],
        angleArc: { center: 0, a: 1, b: 2, label: '109.5°' }
      },
      transforms: [
        { label: 'Swap C with Si → Silane (SiH₄)', target: { Si: 1, H: 4 } },
        { label: 'Add 1 O → Methanol (CH₃OH)', target: { C: 1, H: 4, O: 1 } }
      ]
    },
    {
      id: 'ammonia',
      name: 'Ammonia',
      commonName: 'Nitrogen Trihydride',
      formula: 'NH₃',
      composition: { N: 1, H: 3 },
      bondType: 'Polar Covalent',
      deltaEN: 0.84,
      geometry: 'Trigonal Pyramidal (107°)',
      bondAngle: '107°',
      polarity: 'Polar',
      state: 'Gas at 25°C',
      boilingPoint: '-33.3°C',
      bondExplanation:
        'Nitrogen forms three polar single covalent bonds (N–H) with Hydrogen atoms while keeping one unshared lone pair of electrons.',
      structureExplanation:
        'Like water, Nitrogen’s lone pair pushes the three N–H bonds slightly downward from the ideal 109.5° tetrahedral angle to 107°, forming a three-legged pyramid.',
      periodicInsight:
        'Nitrogen (Group 15) has 5 valence electrons, so it needs exactly 3 shared electrons from Hydrogen to achieve a Neon-like 8-electron outer shell.',
      funFact:
        'Ammonia synthesized via the Haber-Bosch process produces fertilizers that help feed nearly half the world’s population.',
      structure: {
        nodes: [
          { sym: 'N', x: 0, y: -0.25, lonePairs: 1, delta: 'δ⁻' },
          { sym: 'H', x: -0.82, y: 0.38, delta: 'δ⁺' },
          { sym: 'H', x: 0, y: 0.72, delta: 'δ⁺' },
          { sym: 'H', x: 0.82, y: 0.38, delta: 'δ⁺' }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent']
        ],
        angleArc: { center: 0, a: 1, b: 3, label: '107°' }
      },
      transforms: [
        { label: 'Swap N with P → Phosphine (PH₃)', target: { P: 1, H: 3 } }
      ]
    },
    {
      id: 'sodium-chloride',
      name: 'Sodium Chloride',
      commonName: 'Table Salt',
      formula: 'NaCl',
      composition: { Na: 1, Cl: 1 },
      bondType: 'Ionic',
      deltaEN: 2.23,
      geometry: 'Ionic Pair / Cubic Lattice',
      bondAngle: '90° (crystal)',
      polarity: 'Ionic',
      state: 'Crystalline Solid at 25°C',
      boilingPoint: '1,465°C',
      bondExplanation:
        'Instead of sharing electrons, Sodium transfers its single outer valence electron completely to Chlorine (ΔEN = 2.23). This produces a positively charged Na⁺ cation and a negatively charged Cl⁻ anion held together by strong electrostatic attraction.',
      structureExplanation:
        'In solid table salt, billions of Na⁺ and Cl⁻ ions pack into a repeating 3D face-centered cubic crystal lattice — which is why individual salt grains naturally grow as tiny cubes!',
      periodicInsight:
        'Alkali metals (Group 1, like Na) easily lose 1 electron while halogens (Group 17, like Cl) eagerly gain 1 electron — the classic periodic table ionic pairing.',
      funFact:
        'Separately, Sodium explodes in water and Chlorine is a toxic green gas — yet when bonded ionically, they form edible salt essential for human nerve impulses!',
      structure: {
        nodes: [
          { sym: 'Na', x: -0.68, y: 0, charge: '+' },
          { sym: 'Cl', x: 0.68, y: 0, charge: '−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 1, 'ionic']]
      },
      transforms: [
        { label: 'Swap Na with K → Potassium Chloride (KCl)', target: { K: 1, Cl: 1 } },
        { label: 'Swap Cl with F → Sodium Fluoride (NaF)', target: { Na: 1, F: 1 } },
        { label: 'Swap Na with H → Hydrochloric Acid (HCl)', target: { H: 1, Cl: 1 } }
      ]
    },
    {
      id: 'hydrochloric-acid',
      name: 'Hydrogen Chloride',
      commonName: 'Hydrochloric Acid (in water)',
      formula: 'HCl',
      composition: { H: 1, Cl: 1 },
      bondType: 'Polar Covalent',
      deltaEN: 0.96,
      geometry: 'Linear (Diatomic)',
      bondAngle: '—',
      polarity: 'Polar',
      state: 'Gas at 25°C (Acid in water)',
      boilingPoint: '-85.1°C',
      bondExplanation:
        'Hydrogen and Chlorine share one pair of electrons in a strongly polar single covalent bond (H–Cl). Chlorine (EN 3.16) pulls electron density heavily toward itself.',
      structureExplanation:
        'Chlorine completes its octet with 1 shared pair and 3 lone pairs, while Hydrogen completes its 2-electron duet. Dissolved in water, it dissociates completely into H⁺ and Cl⁻ ions.',
      periodicInsight:
        'Halogens (Group 17) need just 1 electron to match the neighboring Noble Gas (Argon), so they form 1:1 hydrogen halides (HF, HCl, HBr, HI).',
      funFact:
        'Your own stomach lining produces hydrochloric acid (pH ~1.5–2) to digest proteins and neutralize harmful bacteria.',
      structure: {
        nodes: [
          { sym: 'H', x: -0.62, y: 0, delta: 'δ⁺' },
          { sym: 'Cl', x: 0.62, y: 0, lonePairs: 3, delta: 'δ⁻' }
        ],
        bonds: [[0, 1, 1, 'covalent']]
      },
      transforms: [
        { label: 'Swap H with Na → Table Salt (NaCl)', target: { Na: 1, Cl: 1 } },
        { label: 'Swap Cl with F → Hydrogen Fluoride (HF)', target: { H: 1, F: 1 } }
      ]
    },
    {
      id: 'hydrogen-fluoride',
      name: 'Hydrogen Fluoride',
      commonName: 'Hydrofluoric Acid (aqueous)',
      formula: 'HF',
      composition: { H: 1, F: 1 },
      bondType: 'Strongly Polar Covalent',
      deltaEN: 1.78,
      geometry: 'Linear (Diatomic)',
      bondAngle: '—',
      polarity: 'Strongly Polar',
      state: 'Gas / Volatile Liquid',
      boilingPoint: '19.5°C',
      bondExplanation:
        'Hydrogen bonds covalently with Fluorine — the single most electronegative element on the periodic table (EN 3.98) — creating an intensely polarized single covalent bond.',
      structureExplanation:
        'Because of the huge electronegativity pull (ΔEN = 1.78), HF molecules form exceptionally strong intermolecular hydrogen bonds, giving HF a much higher boiling point than HCl.',
      periodicInsight:
        'Fluorine (Period 2, Group 17) sits at the top-right corner of the reactive periodic table, where atomic radius is smallest and electron attraction peaks.',
      funFact:
        'Hydrofluoric acid is famous in chemistry labs for being able to etch and dissolve silicon glass (SiO₂), so it must be stored in special plastic bottles.',
      structure: {
        nodes: [
          { sym: 'H', x: -0.60, y: 0, delta: 'δ⁺' },
          { sym: 'F', x: 0.60, y: 0, lonePairs: 3, delta: 'δ⁻' }
        ],
        bonds: [[0, 1, 1, 'covalent']]
      },
      transforms: [
        { label: 'Swap H with Li → Lithium Fluoride (LiF)', target: { Li: 1, F: 1 } }
      ]
    },
    {
      id: 'chlorine-gas',
      name: 'Chlorine Gas',
      commonName: 'Dichlorine',
      formula: 'Cl₂',
      composition: { Cl: 2 },
      bondType: 'Nonpolar Covalent',
      deltaEN: 0.0,
      geometry: 'Linear (Diatomic)',
      bondAngle: '—',
      polarity: 'Nonpolar',
      state: 'Gas at 25°C',
      boilingPoint: '-34.0°C',
      bondExplanation:
        'Two Chlorine atoms each contribute 1 electron to form a nonpolar single covalent bond (Cl–Cl), leaving 3 lone pairs on each atom.',
      structureExplanation:
        'Both identical atoms tug equally on the shared electron pair, yielding a completely symmetric nonpolar diatomic molecule.',
      periodicInsight:
        'All Group 17 halogens have 7 valence electrons and naturally pair up into X₂ molecules (F₂, Cl₂, Br₂, I₂) with single covalent bonds.',
      funFact:
        'Chlorine gets its name from the Greek word chloros (“pale green”) after its yellow-green gas color; in small controlled doses it purifies drinking water worldwide.',
      structure: {
        nodes: [
          { sym: 'Cl', x: -0.62, y: 0, lonePairs: 3 },
          { sym: 'Cl', x: 0.62, y: 0, lonePairs: 3 }
        ],
        bonds: [[0, 1, 1, 'covalent']]
      },
      transforms: [
        { label: 'Swap 1 Cl with Na → Table Salt (NaCl)', target: { Na: 1, Cl: 1 } }
      ]
    },
    {
      id: 'fluorine-gas',
      name: 'Fluorine Gas',
      commonName: 'Difluorine',
      formula: 'F₂',
      composition: { F: 2 },
      bondType: 'Nonpolar Covalent',
      deltaEN: 0.0,
      geometry: 'Linear (Diatomic)',
      bondAngle: '—',
      polarity: 'Nonpolar',
      state: 'Gas at 25°C',
      boilingPoint: '-188.1°C',
      bondExplanation:
        'Two Fluorine atoms share one pair of electrons in a single covalent bond (F–F). Because Fluorine atoms are so tiny, repulsion between their dense lone pairs makes the F–F bond surprisingly easy to break.',
      structureExplanation:
        'Each Fluorine achieves a Neon-like 8-electron outer shell with 1 shared bond and 3 lone pairs.',
      periodicInsight:
        'Fluorine (Atomic #9) is the most chemically reactive element — it even reacts with heavy noble gases like Xenon under the right conditions!',
      funFact:
        'Fluorine compounds make Teflon non-stick cookware slippery and strengthen tooth enamel as fluoride.',
      structure: {
        nodes: [
          { sym: 'F', x: -0.62, y: 0, lonePairs: 3 },
          { sym: 'F', x: 0.62, y: 0, lonePairs: 3 }
        ],
        bonds: [[0, 1, 1, 'covalent']]
      },
      transforms: [
        { label: 'Swap 1 F with Na → Sodium Fluoride (NaF)', target: { Na: 1, F: 1 } }
      ]
    },
    {
      id: 'sulfur-dioxide',
      name: 'Sulfur Dioxide',
      commonName: 'Volcanic Gas',
      formula: 'SO₂',
      composition: { S: 1, O: 2 },
      bondType: 'Polar Covalent (Resonance)',
      deltaEN: 0.86,
      geometry: 'Bent (119°)',
      bondAngle: '119°',
      polarity: 'Polar',
      state: 'Gas at 25°C',
      boilingPoint: '-10.0°C',
      bondExplanation:
        'Sulfur bonds to two Oxygen atoms through resonance-stabilized double bonds (O=S=O), while keeping one lone electron pair on the central Sulfur atom.',
      structureExplanation:
        'Unlike linear CO₂, Sulfur has 6 valence electrons instead of 4 — so that extra lone pair on Sulfur bends the molecule to 119° and makes SO₂ polar!',
      periodicInsight:
        'Notice what happened when you swapped Carbon (Group 14) for Sulfur (Group 16): going from 4 to 6 valence electrons changed a linear nonpolar gas (CO₂) into a bent polar gas (SO₂)!',
      funFact:
        'Volcanoes emit massive plumes of SO₂; in tiny quantities winemakers also use sulfites derived from SO₂ as antioxidants.',
      structure: {
        nodes: [
          { sym: 'S', x: 0, y: -0.25, lonePairs: 1, delta: 'δ⁺' },
          { sym: 'O', x: -0.84, y: 0.36, lonePairs: 2, delta: 'δ⁻' },
          { sym: 'O', x: 0.84, y: 0.36, lonePairs: 2, delta: 'δ⁻' }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [0, 2, 2, 'covalent']
        ],
        angleArc: { center: 0, a: 1, b: 2, label: '119°' }
      },
      transforms: [
        { label: 'Add 1 O → Sulfur Trioxide (SO₃)', target: { S: 1, O: 3 } },
        { label: 'Swap S with C → Carbon Dioxide (CO₂)', target: { C: 1, O: 2 } }
      ]
    },
    {
      id: 'sulfur-trioxide',
      name: 'Sulfur Trioxide',
      commonName: 'Sulfuric Anhydride',
      formula: 'SO₃',
      composition: { S: 1, O: 3 },
      bondType: 'Polar Covalent Bonds (Nonpolar Molecule)',
      deltaEN: 0.86,
      geometry: 'Trigonal Planar (120°)',
      bondAngle: '120°',
      polarity: 'Nonpolar',
      state: 'Volatile Liquid / Solid',
      boilingPoint: '45°C',
      bondExplanation:
        'Sulfur uses all 6 of its valence electrons to bond symmetrically with three Oxygen atoms via resonance double bonds.',
      structureExplanation:
        'With zero lone pairs on Sulfur and three identical S=O bonds spaced evenly in a flat triangle (120° apart), the polar dipoles cancel perfectly.',
      periodicInsight:
        'Being in Period 3 gives Sulfur access to expanded valence bonding, letting it link with 3 Oxygen atoms in a flat 120° triangle.',
      funFact:
        'When SO₃ reacts vigorously with Water (H₂O), it directly produces Sulfuric Acid (H₂SO₄) — the most manufactured industrial chemical on Earth.',
      structure: {
        nodes: [
          { sym: 'S', x: 0, y: 0 },
          { sym: 'O', x: 0, y: -0.92, lonePairs: 2 },
          { sym: 'O', x: -0.80, y: 0.46, lonePairs: 2 },
          { sym: 'O', x: 0.80, y: 0.46, lonePairs: 2 }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [0, 2, 2, 'covalent'],
          [0, 3, 2, 'covalent']
        ],
        angleArc: { center: 0, a: 1, b: 3, label: '120°' }
      },
      transforms: [
        { label: 'Remove 1 O → Sulfur Dioxide (SO₂)', target: { S: 1, O: 2 } }
      ]
    },
    {
      id: 'hydrogen-sulfide',
      name: 'Hydrogen Sulfide',
      commonName: 'Rotten Egg Gas',
      formula: 'H₂S',
      composition: { H: 2, S: 1 },
      bondType: 'Slightly Polar Covalent',
      deltaEN: 0.38,
      geometry: 'Bent (92.1°)',
      bondAngle: '92.1°',
      polarity: 'Polar',
      state: 'Gas at 25°C',
      boilingPoint: '-60.0°C',
      bondExplanation:
        'Sulfur forms two single covalent bonds with Hydrogen (H–S–H). Because Sulfur (EN 2.58) is much less electronegative than Oxygen (EN 3.44), H₂S cannot form strong hydrogen bonds between molecules.',
      structureExplanation:
        'Like Oxygen, Sulfur has 6 valence electrons (2 bonding pairs + 2 lone pairs), creating a bent molecule — yet because H₂S lacks strong intermolecular hydrogen bonding, it is a gas at room temperature while H₂O is a liquid!',
      periodicInsight:
        'Comparing H₂O and H₂S is a textbook periodic trend lesson: both central atoms are in Group 16, giving identical formulas, but moving down a period changes electronegativity and boiling point dramatically.',
      funFact:
        'H₂S creates the unmistakable rotten-egg smell near hot springs and deep-sea hydrothermal vents, where chemosynthetic bacteria actually use it as food!',
      structure: {
        nodes: [
          { sym: 'S', x: 0, y: -0.24, lonePairs: 2 },
          { sym: 'H', x: -0.74, y: 0.48 },
          { sym: 'H', x: 0.74, y: 0.48 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent']
        ],
        angleArc: { center: 0, a: 1, b: 2, label: '92.1°' }
      },
      transforms: [
        { label: 'Swap S with O → Water (H₂O)', target: { H: 2, O: 1 } }
      ]
    },
    {
      id: 'silicon-dioxide',
      name: 'Silicon Dioxide',
      commonName: 'Quartz / Silica Sand',
      formula: 'SiO₂',
      composition: { Si: 1, O: 2 },
      bondType: 'Polar Covalent Network',
      deltaEN: 1.54,
      geometry: 'Tetrahedral Network (SiO₂ unit)',
      bondAngle: '109.5° (crystal)',
      polarity: 'Network Solid',
      state: 'Hard Solid at 25°C',
      boilingPoint: '2,950°C',
      bondExplanation:
        'Unlike individual CO₂ gas molecules, Silicon (Period 3) is too large to form stable π double bonds with Oxygen — instead, each Silicon forms four strong single covalent bonds in an endless 3D Si–O–Si network (1:2 ratio).',
      structureExplanation:
        'This continuous covalent crystal lattice is why Quartz (SiO₂) is a rock-hard mineral melting at 1,710°C while its Group 14 cousin Carbon Dioxide (CO₂) is a gas at room temperature!',
      periodicInsight:
        'Silicon sits directly below Carbon in Group 14 (both have 4 valence electrons), showing how atomic size down a group transforms a gas into quartz crystal.',
      funFact:
        'Most beach sand, window glass, quartz watches, and amethyst gemstones are made almost entirely of Silicon Dioxide!',
      structure: {
        nodes: [
          { sym: 'Si', x: 0, y: 0 },
          { sym: 'O', x: -0.92, y: 0, lonePairs: 2 },
          { sym: 'O', x: 0.92, y: 0, lonePairs: 2 }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [0, 2, 2, 'covalent']
        ]
      },
      transforms: [
        { label: 'Swap Si with C → Carbon Dioxide (CO₂)', target: { C: 1, O: 2 } }
      ]
    },
    {
      id: 'magnesium-oxide',
      name: 'Magnesium Oxide',
      commonName: 'Magnesia',
      formula: 'MgO',
      composition: { Mg: 1, O: 1 },
      bondType: 'Ionic',
      deltaEN: 2.13,
      geometry: 'Ionic Pair / Cubic Lattice',
      bondAngle: '90° (crystal)',
      polarity: 'Ionic',
      state: 'White Solid at 25°C',
      boilingPoint: '3,600°C',
      bondExplanation:
        'Magnesium transfers BOTH of its outer valence electrons to Oxygen, forming doubly charged Mg²⁺ and O²⁻ ions. Because the charges are 2+ and 2−, the electrostatic ionic attraction is dramatically stronger than in NaCl!',
      structureExplanation:
        'Strong doubly charged ionic bonds pack Mg²⁺ and O²⁻ tightly into a heat-proof cubic crystal with a staggering 2,852°C melting point.',
      periodicInsight:
        'Group 2 metals (2 valence e⁻) + Group 16 nonmetals (6 valence e⁻) form exact 1:1 doubly charged ionic compounds.',
      funFact:
        'Magnesium oxide lines blast furnaces because it resists extreme heat, and gymnasts use magnesium compounds for grip.',
      structure: {
        nodes: [
          { sym: 'Mg', x: -0.68, y: 0, charge: '2+' },
          { sym: 'O', x: 0.68, y: 0, charge: '2−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 2, 'ionic']]
      },
      transforms: [
        { label: 'Swap Mg with Ca → Calcium Oxide (CaO)', target: { Ca: 1, O: 1 } }
      ]
    },
    {
      id: 'calcium-oxide',
      name: 'Calcium Oxide',
      commonName: 'Quicklime',
      formula: 'CaO',
      composition: { Ca: 1, O: 1 },
      bondType: 'Ionic',
      deltaEN: 2.44,
      geometry: 'Ionic Pair / Cubic Lattice',
      bondAngle: '90° (crystal)',
      polarity: 'Ionic',
      state: 'White Solid at 25°C',
      boilingPoint: '2,850°C',
      bondExplanation:
        'Calcium donates 2 valence electrons to Oxygen, producing Ca²⁺ and O²⁻ ions bound by powerful electrostatic attraction (ΔEN = 2.44).',
      structureExplanation:
        'Calcium drops down to an Argon-like electron core while Oxygen fills its Neon-like octet, locking into a durable ionic lattice.',
      periodicInsight:
        'Calcium (Period 4, Group 2) and Oxygen (Period 2, Group 16) pair in a clean 1:1 ionic ratio.',
      funFact:
        'Heated Calcium Oxide glows brilliant white — the origin of the theatrical phrase “in the limelight”!',
      structure: {
        nodes: [
          { sym: 'Ca', x: -0.68, y: 0, charge: '2+' },
          { sym: 'O', x: 0.68, y: 0, charge: '2−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 2, 'ionic']]
      },
      transforms: [
        { label: 'Swap O with 2 Cl → Calcium Chloride (CaCl₂)', target: { Ca: 1, Cl: 2 } }
      ]
    },
    {
      id: 'calcium-chloride',
      name: 'Calcium Chloride',
      commonName: 'De-icing Salt',
      formula: 'CaCl₂',
      composition: { Ca: 1, Cl: 2 },
      bondType: 'Ionic',
      deltaEN: 2.16,
      geometry: 'Ionic Triplet / Crystal',
      bondAngle: '180° (gas unit)',
      polarity: 'Ionic',
      state: 'White Solid at 25°C',
      boilingPoint: '1,935°C',
      bondExplanation:
        'Calcium has 2 valence electrons to give away, while each Chlorine atom can only accept 1 electron. Therefore, one Ca²⁺ ion bonds ionically with two Cl⁻ ions.',
      structureExplanation:
        'The total positive charge (+2) balances two negative charges (2 × −1 = −2) to produce an electrically neutral ionic salt.',
      periodicInsight:
        'Group 2 (+2) + Group 17 (−1) always gives an MX₂ formula (like MgCl₂ and CaCl₂) by charge balance.',
      funFact:
        'Calcium chloride releases heat as it dissolves in water, making it super effective for melting icy sidewalks and roads in winter!',
      structure: {
        nodes: [
          { sym: 'Ca', x: 0, y: 0, charge: '2+' },
          { sym: 'Cl', x: -0.95, y: 0, charge: '−', lonePairs: 4 },
          { sym: 'Cl', x: 0.95, y: 0, charge: '−', lonePairs: 4 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [0, 2, 1, 'ionic']
        ]
      },
      transforms: [
        { label: 'Swap Ca with 1 Na & remove 1 Cl → NaCl', target: { Na: 1, Cl: 1 } }
      ]
    },
    {
      id: 'potassium-chloride',
      name: 'Potassium Chloride',
      commonName: 'Salt Substitute',
      formula: 'KCl',
      composition: { K: 1, Cl: 1 },
      bondType: 'Ionic',
      deltaEN: 2.34,
      geometry: 'Ionic Pair / Cubic Lattice',
      bondAngle: '90° (crystal)',
      polarity: 'Ionic',
      state: 'White Crystalline Solid',
      boilingPoint: '1,420°C',
      bondExplanation:
        'Potassium (EN 0.82) transfers its single outer 4s electron to Chlorine (EN 3.16), creating K⁺ and Cl⁻ ions that BOTH match Argon’s stable 18-electron configuration!',
      structureExplanation:
        'K⁺ and Cl⁻ are isoelectronic (both have 18 electrons!) and stack into a clean cubic crystal.',
      periodicInsight:
        'Potassium sits directly below Sodium in Group 1, so KCl mimics NaCl’s 1:1 ionic chemistry closely.',
      funFact:
        'Used in sodium-free salt substitutes and fertilizer blends to supply plants with essential potassium.',
      structure: {
        nodes: [
          { sym: 'K', x: -0.68, y: 0, charge: '+' },
          { sym: 'Cl', x: 0.68, y: 0, charge: '−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 1, 'ionic']]
      },
      transforms: [
        { label: 'Swap Cl with I → Potassium Iodide (KI)', target: { K: 1, I: 1 } }
      ]
    },
    {
      id: 'potassium-iodide',
      name: 'Potassium Iodide',
      commonName: 'Iodized Salt Additive',
      formula: 'KI',
      composition: { K: 1, I: 1 },
      bondType: 'Ionic',
      deltaEN: 1.84,
      geometry: 'Ionic Pair / Cubic Lattice',
      bondAngle: '90° (crystal)',
      polarity: 'Ionic',
      state: 'White Solid at 25°C',
      boilingPoint: '1,330°C',
      bondExplanation:
        'Potassium donates 1 valence electron to Iodine, forming K⁺ and I⁻ ions joined by electrostatic ionic attraction.',
      structureExplanation:
        'Because Iodine is a large Period 5 halogen, the ionic distance is wider than in KCl, making KI slightly softer and lower-melting.',
      periodicInsight:
        'Group 1 alkali metal + Group 17 halogen = 1:1 halide salt.',
      funFact:
        'KI is the famous catalyst that turns Hydrogen Peroxide (H₂O₂) into giant foaming “Elephant Toothpaste” in chemistry demonstrations!',
      structure: {
        nodes: [
          { sym: 'K', x: -0.68, y: 0, charge: '+' },
          { sym: 'I', x: 0.68, y: 0, charge: '−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 1, 'ionic']]
      },
      transforms: []
    },
    {
      id: 'lithium-fluoride',
      name: 'Lithium Fluoride',
      commonName: 'Optical Salt Crystal',
      formula: 'LiF',
      composition: { Li: 1, F: 1 },
      bondType: 'Ionic',
      deltaEN: 3.00,
      geometry: 'Ionic Pair / Cubic Lattice',
      bondAngle: '90° (crystal)',
      polarity: 'Ionic',
      state: 'White Solid at 25°C',
      boilingPoint: '1,676°C',
      bondExplanation:
        'With an enormous electronegativity difference (ΔEN = 3.00), Lithium hands off its single valence electron to Fluorine, creating tiny, tightly packed Li⁺ and F⁻ ions.',
      structureExplanation:
        'Li⁺ matches Helium (2 electrons) and F⁻ matches Neon (10 electrons); their small sizes produce high lattice energy.',
      periodicInsight:
        'Opposite ends of Period 2 — Group 1 Lithium and Group 17 Fluorine — create one of the purest ionic bonds in chemistry.',
      funFact:
        'Lithium Fluoride crystals transmit ultraviolet light better than almost any other material, so they are used in space telescope optics.',
      structure: {
        nodes: [
          { sym: 'Li', x: -0.65, y: 0, charge: '+' },
          { sym: 'F', x: 0.65, y: 0, charge: '−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 1, 'ionic']]
      },
      transforms: []
    },
    {
      id: 'sodium-fluoride',
      name: 'Sodium Fluoride',
      commonName: 'Toothpaste Fluoride',
      formula: 'NaF',
      composition: { Na: 1, F: 1 },
      bondType: 'Ionic',
      deltaEN: 3.05,
      geometry: 'Ionic Pair / Cubic Lattice',
      bondAngle: '90° (crystal)',
      polarity: 'Ionic',
      state: 'White Solid at 25°C',
      boilingPoint: '1,695°C',
      bondExplanation:
        'Sodium loses 1 electron to ultra-electronegative Fluorine (ΔEN = 3.05), resulting in Na⁺ and F⁻ ions that both achieve Neon’s 10-electron closed shell.',
      structureExplanation:
        'Both ions are isoelectronic with Neon and pack into a sturdy cubic ionic crystal.',
      periodicInsight:
        'Moving up Group 17 from Cl to F increases electronegativity from 3.16 to 3.98, making NaF even more strongly ionic than NaCl.',
      funFact:
        'Minute amounts of Sodium Fluoride in toothpaste help rebuild tooth enamel into acid-resistant fluorapatite.',
      structure: {
        nodes: [
          { sym: 'Na', x: -0.68, y: 0, charge: '+' },
          { sym: 'F', x: 0.68, y: 0, charge: '−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 1, 'ionic']]
      },
      transforms: [
        { label: 'Swap F with Cl → Table Salt (NaCl)', target: { Na: 1, Cl: 1 } }
      ]
    },
    {
      id: 'sodium-hydroxide',
      name: 'Sodium Hydroxide',
      commonName: 'Lye / Caustic Soda',
      formula: 'NaOH',
      composition: { Na: 1, O: 1, H: 1 },
      bondType: 'Ionic + Polar Covalent',
      deltaEN: 2.51,
      geometry: 'Ionic Pair + Covalent OH⁻',
      bondAngle: '180° (gas unit)',
      polarity: 'Ionic',
      state: 'White Solid at 25°C',
      boilingPoint: '1,388°C',
      bondExplanation:
        'NaOH showcases BOTH major bond types in one compound! Oxygen and Hydrogen share electrons in a polar covalent hydroxide ion (OH⁻), which then bonds ionically to a positive Sodium ion (Na⁺).',
      structureExplanation:
        'Because OH⁻ stays glued together covalently while Na⁺ detaches easily in water, NaOH acts as a classic strong base.',
      periodicInsight:
        'Combining an Alkali Metal (Na) with a covalent nonmetal group (O–H) demonstrates polyatomic ionic chemistry.',
      funFact:
        'Sodium hydroxide is used in traditional soapmaking (saponification), turning plant oils into gentle soap bars!',
      structure: {
        nodes: [
          { sym: 'Na', x: -0.95, y: 0, charge: '+' },
          { sym: 'O', x: 0.12, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'H', x: 0.95, y: 0 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [1, 2, 1, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'nitric-oxide',
      name: 'Nitric Oxide',
      commonName: 'Nitrogen Monoxide',
      formula: 'NO',
      composition: { N: 1, O: 1 },
      bondType: 'Polar Covalent (2.5 Bond Order)',
      deltaEN: 0.40,
      geometry: 'Linear (Diatomic)',
      bondAngle: '—',
      polarity: 'Slightly Polar',
      state: 'Gas at 25°C',
      boilingPoint: '-151.7°C',
      bondExplanation:
        'Nitrogen (5 valence e⁻) and Oxygen (6 valence e⁻) have an odd total of 11 valence electrons, forming a unique radical bond of order 2.5 (shown here as a double bond with an unpaired electron).',
      structureExplanation:
        'Its single unpaired electron makes NO highly reactive yet biologically vital as a rapid cellular messenger.',
      periodicInsight:
        'Adjacent Period 2 nonmetals (N #7 and O #8) have close electronegativities (3.04 vs 3.44), producing a mildly polar covalent bond.',
      funFact:
        'Your blood vessels produce tiny bursts of Nitric Oxide to relax smooth muscle and regulate blood pressure — a discovery that won the 1998 Nobel Prize!',
      structure: {
        nodes: [
          { sym: 'N', x: -0.62, y: 0, lonePairs: 1 },
          { sym: 'O', x: 0.62, y: 0, lonePairs: 2 }
        ],
        bonds: [[0, 1, 2, 'covalent']]
      },
      transforms: [
        { label: 'Add 1 O → Nitrogen Dioxide (NO₂)', target: { N: 1, O: 2 } },
        { label: 'Add 1 N → Nitrous Oxide (N₂O)', target: { N: 2, O: 1 } }
      ]
    },
    {
      id: 'nitrogen-dioxide',
      name: 'Nitrogen Dioxide',
      commonName: 'Red-Brown Smog Gas',
      formula: 'NO₂',
      composition: { N: 1, O: 2 },
      bondType: 'Polar Covalent (Resonance)',
      deltaEN: 0.40,
      geometry: 'Bent (134.3°)',
      bondAngle: '134.3°',
      polarity: 'Polar',
      state: 'Reddish-Brown Gas',
      boilingPoint: '21.1°C',
      bondExplanation:
        'Nitrogen shares resonance bonds with two Oxygen atoms, leaving a single unpaired electron on Nitrogen.',
      structureExplanation:
        'That single unpaired electron takes up less space than a full lone pair, so NO₂ bends to a wider 134.3° angle compared to SO₂ (119°).',
      periodicInsight:
        'Adding one more Oxygen to Nitric Oxide immediately shifts a colorless gas (NO) into a deeply colored reddish-brown gas (NO₂).',
      funFact:
        'Nitrogen dioxide is responsible for the brownish haze seen in urban photochemical smog and is an intermediate in making nitric acid.',
      structure: {
        nodes: [
          { sym: 'N', x: 0, y: -0.22 },
          { sym: 'O', x: -0.88, y: 0.28, lonePairs: 2 },
          { sym: 'O', x: 0.88, y: 0.28, lonePairs: 2 }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [0, 2, 1, 'covalent']
        ],
        angleArc: { center: 0, a: 1, b: 2, label: '134.3°' }
      },
      transforms: [
        { label: 'Remove 1 O → Nitric Oxide (NO)', target: { N: 1, O: 1 } }
      ]
    },
    {
      id: 'nitrous-oxide',
      name: 'Nitrous Oxide',
      commonName: 'Laughing Gas',
      formula: 'N₂O',
      composition: { N: 2, O: 1 },
      bondType: 'Polar Covalent (Resonance)',
      deltaEN: 0.40,
      geometry: 'Linear (180°)',
      bondAngle: '180°',
      polarity: 'Slightly Polar',
      state: 'Gas at 25°C',
      boilingPoint: '-88.5°C',
      bondExplanation:
        'Arranged asymmetrically as N–N–O, the molecule resonates between a triple N≡N / single N–O form and a double N=N=O form so every atom satisfies the octet rule.',
      structureExplanation:
        'Like CO₂, N₂O has 16 total valence electrons (isoelectronic!) and adopts a straight 180° linear geometry — but because its ends (N and O) differ, it is slightly polar.',
      periodicInsight:
        'CO₂ (4+6+6 = 16 valence e⁻) and N₂O (5+5+6 = 16 valence e⁻) share identical electron counts and linear shapes!',
      funFact:
        'Used by dentists as a mild anesthetic (“laughing gas”), as a whipped-cream propellant, and as an oxidizer in hybrid rocket engines.',
      structure: {
        nodes: [
          { sym: 'N', x: -0.95, y: 0, lonePairs: 1 },
          { sym: 'N', x: 0, y: 0 },
          { sym: 'O', x: 0.95, y: 0, lonePairs: 2 }
        ],
        bonds: [
          [0, 1, 3, 'covalent'],
          [1, 2, 1, 'covalent']
        ],
        angleArc: { center: 1, a: 0, b: 2, label: '180°' }
      },
      transforms: []
    },
    {
      id: 'iron-oxide',
      name: 'Iron(III) Oxide',
      commonName: 'Rust / Hematite',
      formula: 'Fe₂O₃',
      composition: { Fe: 2, O: 3 },
      bondType: 'Ionic (Transition Metal Oxide)',
      deltaEN: 1.61,
      geometry: 'Crystal Oxide Lattice',
      bondAngle: 'Octahedral lattice',
      polarity: 'Ionic Solid',
      state: 'Red-Brown Solid at 25°C',
      boilingPoint: 'Decomposes >1,565°C',
      bondExplanation:
        'Two Iron atoms each lose 3 electrons (becoming Fe³⁺, total +6), which are accepted by three Oxygen atoms (becoming O²⁻, total −6) to form a charge-balanced ionic oxide.',
      structureExplanation:
        'Fe³⁺ and O²⁻ ions form a dense rhombohedral hematite lattice that absorbs blue-green light and reflects rust red.',
      periodicInsight:
        'Transition metals like Iron (Group 8) can form multiple oxidation states (Fe²⁺ or Fe³⁺), balancing 2:3 with Group 16 Oxygen.',
      funFact:
        'Iron(III) oxide dust covering the Martian surface is literally what gives Mars its iconic “Red Planet” color!',
      structure: {
        nodes: [
          { sym: 'O', x: -1.10, y: 0.25, charge: '2−' },
          { sym: 'Fe', x: -0.45, y: -0.20, charge: '3+' },
          { sym: 'O', x: 0, y: 0.35, charge: '2−' },
          { sym: 'Fe', x: 0.45, y: -0.20, charge: '3+' },
          { sym: 'O', x: 1.10, y: 0.25, charge: '2−' }
        ],
        bonds: [
          [0, 1, 2, 'ionic'],
          [1, 2, 1, 'ionic'],
          [2, 3, 1, 'ionic'],
          [3, 4, 2, 'ionic']
        ]
      },
      transforms: []
    },
    {
      id: 'aluminum-oxide',
      name: 'Aluminum Oxide',
      commonName: 'Corundum (Sapphire / Ruby)',
      formula: 'Al₂O₃',
      composition: { Al: 2, O: 3 },
      bondType: 'Ionic (with Covalent Character)',
      deltaEN: 1.83,
      geometry: 'Corundum Crystal Lattice',
      bondAngle: 'Octahedral lattice',
      polarity: 'Ionic Solid',
      state: 'Ultra-Hard Solid at 25°C',
      boilingPoint: '2,977°C',
      bondExplanation:
        'Two Aluminum atoms donate 3 valence electrons each (2 × Al³⁺ = +6) to three Oxygen atoms (3 × O²⁻ = −6), creating exceptionally tough ionic bonds.',
      structureExplanation:
        'Its compact crystalline packing makes Al₂O₃ a 9 on the Mohs hardness scale — second only to diamond among natural minerals!',
      periodicInsight:
        'Group 13 Aluminum (+3) + Group 16 Oxygen (−2) criss-cross cleanly into the Al₂O₃ formula.',
      funFact:
        'Pure Al₂O₃ crystal is corundum: add a trace of Chromium and it becomes a Ruby; add Titanium & Iron and it becomes a blue Sapphire!',
      structure: {
        nodes: [
          { sym: 'O', x: -1.10, y: 0.25, charge: '2−' },
          { sym: 'Al', x: -0.45, y: -0.20, charge: '3+' },
          { sym: 'O', x: 0, y: 0.35, charge: '2−' },
          { sym: 'Al', x: 0.45, y: -0.20, charge: '3+' },
          { sym: 'O', x: 1.10, y: 0.25, charge: '2−' }
        ],
        bonds: [
          [0, 1, 2, 'ionic'],
          [1, 2, 1, 'ionic'],
          [2, 3, 1, 'ionic'],
          [3, 4, 2, 'ionic']
        ]
      },
      transforms: []
    },
    {
      id: 'formaldehyde',
      name: 'Formaldehyde',
      commonName: 'Methanal',
      formula: 'CH₂O',
      composition: { C: 1, H: 2, O: 1 },
      bondType: 'Polar Covalent',
      deltaEN: 0.89,
      geometry: 'Trigonal Planar (120°)',
      bondAngle: '120°',
      polarity: 'Polar',
      state: 'Gas at 25°C',
      boilingPoint: '-19°C',
      bondExplanation:
        'Carbon forms a double covalent bond with Oxygen (C=O, a carbonyl group) and two single covalent bonds with Hydrogen — using all 4 of Carbon’s valence electrons.',
      structureExplanation:
        'Three bonding domains around Carbon (with no lone pairs) lie flat in a single plane at roughly 120° angles. The strong C=O dipole makes the molecule polar.',
      periodicInsight:
        'Shows Carbon’s remarkable versatility: combining single bonds (to H) and a double bond (to O) in the same molecule.',
      funFact:
        'Formaldehyde is the simplest aldehyde and has even been detected floating in interstellar dust clouds between stars.',
      structure: {
        nodes: [
          { sym: 'C', x: 0, y: 0.12 },
          { sym: 'O', x: 0, y: -0.82, lonePairs: 2, delta: 'δ⁻' },
          { sym: 'H', x: -0.80, y: 0.62, delta: 'δ⁺' },
          { sym: 'H', x: 0.80, y: 0.62, delta: 'δ⁺' }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent']
        ],
        angleArc: { center: 0, a: 1, b: 3, label: '120°' }
      },
      transforms: []
    },
    {
      id: 'ethylene',
      name: 'Ethylene',
      commonName: 'Ethene',
      formula: 'C₂H₄',
      composition: { C: 2, H: 4 },
      bondType: 'Nonpolar Covalent',
      deltaEN: 0.35,
      geometry: 'Planar (120° around each C)',
      bondAngle: '120°',
      polarity: 'Nonpolar',
      state: 'Gas at 25°C',
      boilingPoint: '-103.7°C',
      bondExplanation:
        'Two Carbon atoms join via a double covalent bond (C=C), while each Carbon also shares single covalent bonds with two Hydrogens.',
      structureExplanation:
        'The C=C double bond prevents twisting, locking all 6 atoms into a completely flat planar geometry.',
      periodicInsight:
        'Carbon’s ability to bond strongly to itself in chains and double bonds is why millions of organic compounds exist.',
      funFact:
        'Ripening bananas and apples naturally release tiny amounts of ethylene gas as a plant hormone — which is why putting fruit in a paper bag ripens it faster!',
      structure: {
        nodes: [
          { sym: 'C', x: -0.45, y: 0 },
          { sym: 'C', x: 0.45, y: 0 },
          { sym: 'H', x: -1.05, y: -0.62 },
          { sym: 'H', x: -1.05, y: 0.62 },
          { sym: 'H', x: 1.05, y: -0.62 },
          { sym: 'H', x: 1.05, y: 0.62 }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [1, 4, 1, 'covalent'],
          [1, 5, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Remove 2 H → Acetylene (C₂H₂)', target: { C: 2, H: 2 } }
      ]
    },
    {
      id: 'acetylene',
      name: 'Acetylene',
      commonName: 'Ethyne',
      formula: 'C₂H₂',
      composition: { C: 2, H: 2 },
      bondType: 'Nonpolar Covalent (Triple Bond)',
      deltaEN: 0.35,
      geometry: 'Linear (180°)',
      bondAngle: '180°',
      polarity: 'Nonpolar',
      state: 'Gas at 25°C',
      boilingPoint: '-84°C',
      bondExplanation:
        'Two Carbon atoms share three electron pairs in a high-energy triple covalent bond (H–C≡C–H), with one Hydrogen attached to each end.',
      structureExplanation:
        'Two bonding regions per Carbon push 180° apart, aligning all four atoms into a straight line.',
      periodicInsight:
        'Demonstrates all 4 of Carbon’s valence bonds packed into one triple bond + one single bond.',
      funFact:
        'Burning acetylene with pure oxygen reaches over 3,300°C — hot enough for welding torches to slice straight through thick steel!',
      structure: {
        nodes: [
          { sym: 'H', x: -1.15, y: 0 },
          { sym: 'C', x: -0.42, y: 0 },
          { sym: 'C', x: 0.42, y: 0 },
          { sym: 'H', x: 1.15, y: 0 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [1, 2, 3, 'covalent'],
          [2, 3, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Add 2 H → Ethylene (C₂H₄)', target: { C: 2, H: 4 } }
      ]
    },
    {
      id: 'hydrogen-cyanide',
      name: 'Hydrogen Cyanide',
      commonName: 'Prussic Acid',
      formula: 'HCN',
      composition: { H: 1, C: 1, N: 1 },
      bondType: 'Polar Covalent (Triple Bond)',
      deltaEN: 0.84,
      geometry: 'Linear (180°)',
      bondAngle: '180°',
      polarity: 'Polar',
      state: 'Volatile Liquid / Gas',
      boilingPoint: '25.6°C',
      bondExplanation:
        'Carbon forms a single covalent bond with Hydrogen and a strong triple covalent bond with Nitrogen (H–C≡N), fulfilling every atom’s valence shell.',
      structureExplanation:
        'With only two bonding directions on central Carbon and zero lone pairs, HCN is perfectly linear (180°), yet strongly polar because Nitrogen pulls electrons away from Hydrogen.',
      periodicInsight:
        'Hydrogen (1 bond) + Carbon (4 bonds) + Nitrogen (3 bonds) fit together seamlessly as 1 + 3 = 4.',
      funFact:
        'Though highly toxic to modern cells, chemists believe HCN played a key prebiotic role in synthesizing early amino acids and RNA bases on primitive Earth.',
      structure: {
        nodes: [
          { sym: 'H', x: -0.95, y: 0 },
          { sym: 'C', x: -0.10, y: 0 },
          { sym: 'N', x: 0.88, y: 0, lonePairs: 1 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [1, 2, 3, 'covalent']
        ],
        angleArc: { center: 1, a: 0, b: 2, label: '180°' }
      },
      transforms: []
    },
    {
      id: 'phosphine',
      name: 'Phosphine',
      commonName: 'Phosphorus Trihydride',
      formula: 'PH₃',
      composition: { P: 1, H: 3 },
      bondType: 'Nonpolar Covalent',
      deltaEN: 0.01,
      geometry: 'Trigonal Pyramidal (93.5°)',
      bondAngle: '93.5°',
      polarity: 'Weakly Polar',
      state: 'Gas at 25°C',
      boilingPoint: '-87.7°C',
      bondExplanation:
        'Phosphorus forms three single covalent bonds with Hydrogen. Because Phosphorus (EN 2.19) and Hydrogen (EN 2.20) have nearly identical electronegativity, the P–H bonds are almost completely nonpolar.',
      structureExplanation:
        'Like Ammonia (NH₃), Phosphorus carries one lone pair that bends the three Hydrogen atoms into a pyramid.',
      periodicInsight:
        'Phosphorus sits directly underneath Nitrogen in Group 15 (both have 5 valence electrons), creating an analogous XH₃ pyramid.',
      funFact:
        'Astronomers actively study phosphine in planetary atmospheres (like Jupiter and Saturn) as a fascinating chemical tracer.',
      structure: {
        nodes: [
          { sym: 'P', x: 0, y: -0.25, lonePairs: 1 },
          { sym: 'H', x: -0.80, y: 0.42 },
          { sym: 'H', x: 0, y: 0.72 },
          { sym: 'H', x: 0.80, y: 0.42 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent']
        ],
        angleArc: { center: 0, a: 1, b: 3, label: '93.5°' }
      },
      transforms: [
        { label: 'Swap P with N → Ammonia (NH₃)', target: { N: 1, H: 3 } }
      ]
    },
    {
      id: 'silane',
      name: 'Silane',
      commonName: 'Silicon Tetrahydride',
      formula: 'SiH₄',
      composition: { Si: 1, H: 4 },
      bondType: 'Slightly Polar Covalent',
      deltaEN: 0.30,
      geometry: 'Tetrahedral (109.5°)',
      bondAngle: '109.5°',
      polarity: 'Nonpolar',
      state: 'Gas at 25°C',
      boilingPoint: '-111.9°C',
      bondExplanation:
        'Silicon forms four single covalent bonds with Hydrogen atoms in a symmetric tetrahedral arrangement — Silicon’s direct Group 14 analog to Methane (CH₄).',
      structureExplanation:
        'Four identical Si–H bonds point to the vertices of a tetrahedron (109.5°), cancelling out individual bond dipoles.',
      periodicInsight:
        'Both Carbon and Silicon belong to Group 14 (4 valence electrons), so both pair with 4 Hydrogens.',
      funFact:
        'Silane is essential in microchip manufacturing to deposit ultra-pure silicon layers onto computer processor wafers!',
      structure: {
        nodes: [
          { sym: 'Si', x: 0, y: 0 },
          { sym: 'H', x: 0, y: -0.92 },
          { sym: 'H', x: 0.88, y: 0.35 },
          { sym: 'H', x: -0.88, y: 0.35 },
          { sym: 'H', x: 0, y: 0.92 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [0, 4, 1, 'covalent']
        ],
        angleArc: { center: 0, a: 1, b: 2, label: '109.5°' }
      },
      transforms: [
        { label: 'Swap Si with C → Methane (CH₄)', target: { C: 1, H: 4 } }
      ]
    },
    {
      id: 'methanol',
      name: 'Methanol',
      commonName: 'Wood Alcohol',
      formula: 'CH₃OH',
      composition: { C: 1, H: 4, O: 1 },
      bondType: 'Polar Covalent',
      deltaEN: 1.24,
      geometry: 'Tetrahedral C + Bent O–H',
      bondAngle: '109.5° / 104.5°',
      polarity: 'Polar',
      state: 'Liquid at 25°C',
      boilingPoint: '64.7°C',
      bondExplanation:
        'Carbon bonds singly to three Hydrogens and one Oxygen, and that Oxygen bonds singly to the fourth Hydrogen — introducing a polar hydroxyl (–OH) group.',
      structureExplanation:
        'Replacing just one H on nonpolar Methane gas with an –OH group enables hydrogen bonding, turning a gas (-161°C bp) into a liquid at room temperature!',
      periodicInsight:
        'Combines Carbon (4 bonds), Oxygen (2 bonds), and Hydrogen (1 bond each) in the simplest alcohol molecule.',
      funFact:
        'Methanol serves as clean racing fuel and a key building block for biodegradable plastics and fuel cells.',
      structure: {
        nodes: [
          { sym: 'C', x: -0.40, y: 0 },
          { sym: 'H', x: -0.92, y: -0.68 },
          { sym: 'H', x: -1.12, y: 0.12 },
          { sym: 'H', x: -0.62, y: 0.82 },
          { sym: 'O', x: 0.48, y: -0.08, lonePairs: 2 },
          { sym: 'H', x: 1.08, y: 0.46 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [0, 4, 1, 'covalent'],
          [4, 5, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Remove 1 O → Methane (CH₄)', target: { C: 1, H: 4 } }
      ]
    },
    {
      id: 'sulfuric-acid',
      name: 'Sulfuric Acid',
      commonName: 'Battery Acid / Oil of Vitriol',
      formula: 'H₂SO₄',
      composition: { H: 2, S: 1, O: 4 },
      bondType: 'Polar Covalent',
      deltaEN: 1.24,
      geometry: 'Tetrahedral around Sulfur',
      bondAngle: '109.5°',
      polarity: 'Polar',
      state: 'Dense Liquid at 25°C',
      boilingPoint: '337°C',
      bondExplanation:
        'Central Sulfur forms two double bonds with Oxygen (S=O) and two single bonds to hydroxyl (–OH) groups, which readily donate H⁺ protons in water.',
      structureExplanation:
        'Four Oxygen atoms surround the central Sulfur in a tetrahedral arrangement, stabilizing the sulfate ion (SO₄²⁻) after losing its Hydrogens.',
      periodicInsight:
        'Sulfur (Period 3, Group 16) expands its valence shell to form 6 bonds across four Oxygen neighbors.',
      funFact:
        'Sulfuric acid powers car lead-acid batteries and forms the thick reflective clouds shrouding the planet Venus!',
      structure: {
        nodes: [
          { sym: 'S', x: 0, y: 0 },
          { sym: 'O', x: 0, y: -0.82, lonePairs: 2 },
          { sym: 'O', x: 0, y: 0.82, lonePairs: 2 },
          { sym: 'O', x: -0.82, y: 0, lonePairs: 2 },
          { sym: 'O', x: 0.82, y: 0, lonePairs: 2 },
          { sym: 'H', x: -1.32, y: 0.45 },
          { sym: 'H', x: 1.32, y: -0.45 }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [0, 2, 2, 'covalent'],
          [0, 3, 1, 'covalent'],
          [0, 4, 1, 'covalent'],
          [3, 5, 1, 'covalent'],
          [4, 6, 1, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'brass-alloy',
      name: 'Brass',
      commonName: 'Copper-Zinc Metallic Alloy',
      formula: 'CuZn',
      composition: { Cu: 1, Zn: 1 },
      bondType: 'Metallic Bond (Alloy)',
      deltaEN: 0.25,
      geometry: 'Metallic Crystal Lattice',
      bondAngle: 'Close-packed',
      polarity: 'Metallic Conductor',
      state: 'Golden Solid at 25°C',
      boilingPoint: '~900–940°C (melts)',
      bondExplanation:
        'Metals do not share localized electron pairs or transfer electrons to each other — instead, Copper and Zinc release their valence electrons into a shared “sea of delocalized electrons” surrounding positive metal ions.',
      structureExplanation:
        'Because Zinc and Copper atoms have very similar atomic radii (neighbors #29 and #30 on the periodic table!), Zinc atoms slip smoothly into Copper’s lattice as a substitutional alloy.',
      periodicInsight:
        'Neighboring transition metals Cu (#29) and Zn (#30) have compatible sizes and metallic bonding, making Brass harder and brighter than pure copper.',
      funFact:
        'Brass’s acoustic resonance and low friction make it the go-to alloy for trumpets, trombones, doorknobs, and precision gears!',
      structure: {
        nodes: [
          { sym: 'Cu', x: -0.62, y: 0 },
          { sym: 'Zn', x: 0.62, y: 0 }
        ],
        bonds: [[0, 1, 1, 'metallic']]
      },
      transforms: []
    },

    // --- EXPANDED CATALOG (39 MORE ICONIC COMPOUNDS -> 80 TOTAL) ---
    {
      id: 'baking-soda',
      name: 'Sodium Bicarbonate',
      commonName: 'Baking Soda',
      formula: 'NaHCO₃',
      composition: { Na: 1, H: 1, C: 1, O: 3 },
      bondType: 'Ionic + Polar Covalent',
      deltaEN: 2.51,
      polarity: 'Ionic Salt',
      state: 'White Powder at 25°C',
      bondExplanation:
        'A positive Sodium ion (Na⁺) bonds ionically to a covalently bonded bicarbonate ion (HCO₃⁻), where Carbon shares electrons with three Oxygens and one Hydrogen.',
      funFact:
        'When baking soda meets an acid like vinegar or buttermilk in batter, it releases tiny CO₂ bubbles that make cakes and pancakes rise!',
      structure: {
        nodes: [
          { sym: 'Na', x: -1.45, y: 0, charge: '+' },
          { sym: 'O', x: -0.58, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'C', x: 0.20, y: 0 },
          { sym: 'O', x: 0.20, y: -0.82, lonePairs: 2 },
          { sym: 'O', x: 0.96, y: 0.34, lonePairs: 2 },
          { sym: 'H', x: 1.52, y: -0.08 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [1, 2, 1, 'covalent'],
          [2, 3, 2, 'covalent'],
          [2, 4, 1, 'covalent'],
          [4, 5, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Swap Na with H → Carbonic Acid (H₂CO₃)', target: { H: 2, C: 1, O: 3 } },
        { label: 'Swap H with Na → Washing Soda (Na₂CO₃)', target: { Na: 2, C: 1, O: 3 } }
      ]
    },
    {
      id: 'calcium-carbonate',
      name: 'Calcium Carbonate',
      commonName: 'Chalk / Limestone / Marble',
      formula: 'CaCO₃',
      composition: { Ca: 1, C: 1, O: 3 },
      bondType: 'Ionic + Covalent',
      deltaEN: 2.44,
      polarity: 'Ionic Salt',
      state: 'White Solid at 25°C',
      bondExplanation:
        'A doubly charged Calcium ion (Ca²⁺) bonds ionically to a flat, covalently linked carbonate ion (CO₃²⁻).',
      funFact:
        'Seashells, coral reefs, eggshells, chalk, and the marble of the Taj Mahal are all made primarily of Calcium Carbonate!',
      structure: {
        nodes: [
          { sym: 'Ca', x: -1.25, y: 0, charge: '2+' },
          { sym: 'O', x: -0.35, y: -0.48, charge: '−', lonePairs: 3 },
          { sym: 'O', x: -0.35, y: 0.48, charge: '−', lonePairs: 3 },
          { sym: 'C', x: 0.42, y: 0 },
          { sym: 'O', x: 1.24, y: 0, lonePairs: 2 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [0, 2, 1, 'ionic'],
          [1, 3, 1, 'covalent'],
          [2, 3, 1, 'covalent'],
          [3, 4, 2, 'covalent']
        ]
      },
      transforms: [
        { label: 'Remove CO₂ → Calcium Oxide (CaO)', target: { Ca: 1, O: 1 } }
      ]
    },
    {
      id: 'sodium-carbonate',
      name: 'Sodium Carbonate',
      commonName: 'Washing Soda / Soda Ash',
      formula: 'Na₂CO₃',
      composition: { Na: 2, C: 1, O: 3 },
      bondType: 'Ionic + Covalent',
      deltaEN: 2.51,
      polarity: 'Ionic Salt',
      state: 'White Solid at 25°C',
      bondExplanation:
        'Two Na⁺ cations balance one covalently bonded carbonate anion (CO₃²⁻) through strong electrostatic ionic attraction.',
      funFact:
        'Soda ash is one of the essential ingredients melted with silica sand (SiO₂) to manufacture everyday window and bottle glass.',
      structure: {
        nodes: [
          { sym: 'Na', x: -1.35, y: -0.52, charge: '+' },
          { sym: 'Na', x: -1.35, y: 0.52, charge: '+' },
          { sym: 'O', x: -0.42, y: -0.45, charge: '−', lonePairs: 3 },
          { sym: 'O', x: -0.42, y: 0.45, charge: '−', lonePairs: 3 },
          { sym: 'C', x: 0.36, y: 0 },
          { sym: 'O', x: 1.18, y: 0, lonePairs: 2 }
        ],
        bonds: [
          [0, 2, 1, 'ionic'],
          [1, 3, 1, 'ionic'],
          [2, 4, 1, 'covalent'],
          [3, 4, 1, 'covalent'],
          [4, 5, 2, 'covalent']
        ]
      },
      transforms: [
        { label: 'Swap 1 Na with H → Baking Soda (NaHCO₃)', target: { Na: 1, H: 1, C: 1, O: 3 } }
      ]
    },
    {
      id: 'acetic-acid',
      name: 'Acetic Acid',
      commonName: 'Vinegar (dilute)',
      formula: 'CH₃COOH',
      composition: { C: 2, H: 4, O: 2 },
      bondType: 'Polar Covalent',
      deltaEN: 1.24,
      polarity: 'Polar',
      state: 'Liquid at 25°C',
      bondExplanation:
        'Two Carbons link by a single covalent bond, with one Carbon forming a polar carboxylic acid group (–COOH) that includes a C=O double bond and an O–H bond.',
      funFact:
        'Household vinegar is roughly 5% acetic acid dissolved in water — giving pickles and salad dressings their sharp, tangy flavor!',
      structure: {
        nodes: [
          { sym: 'C', x: -0.78, y: 0 },
          { sym: 'H', x: -1.38, y: -0.52 },
          { sym: 'H', x: -1.42, y: 0.12 },
          { sym: 'H', x: -0.88, y: 0.78 },
          { sym: 'C', x: 0.15, y: 0 },
          { sym: 'O', x: 0.25, y: -0.84, lonePairs: 2 },
          { sym: 'O', x: 0.96, y: 0.40, lonePairs: 2 },
          { sym: 'H', x: 1.54, y: 0.0 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [0, 4, 1, 'covalent'],
          [4, 5, 2, 'covalent'],
          [4, 6, 1, 'covalent'],
          [6, 7, 1, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'ethanol',
      name: 'Ethanol',
      commonName: 'Ethyl Alcohol',
      formula: 'C₂H₅OH',
      composition: { C: 2, H: 6, O: 1 },
      bondType: 'Polar Covalent',
      deltaEN: 1.24,
      polarity: 'Polar',
      state: 'Liquid at 25°C',
      bondExplanation:
        'A two-Carbon chain shares single covalent bonds with five Hydrogens and one polar hydroxyl group (–OH).',
      funFact:
        'Ethanol mixes completely with water thanks to its polar –OH group and is used in hand sanitizers, lab solvents, and renewable biofuels.',
      structure: {
        nodes: [
          { sym: 'C', x: -0.85, y: 0.08 },
          { sym: 'C', x: 0.05, y: -0.08 },
          { sym: 'O', x: 0.92, y: 0.25, lonePairs: 2 },
          { sym: 'H', x: 1.50, y: -0.15 },
          { sym: 'H', x: -1.45, y: -0.35 },
          { sym: 'H', x: -1.42, y: 0.55 },
          { sym: 'H', x: -0.78, y: 0.85 },
          { sym: 'H', x: 0.02, y: -0.85 },
          { sym: 'H', x: 0.16, y: 0.72 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [1, 2, 1, 'covalent'],
          [2, 3, 1, 'covalent'],
          [0, 4, 1, 'covalent'],
          [0, 5, 1, 'covalent'],
          [0, 6, 1, 'covalent'],
          [1, 7, 1, 'covalent'],
          [1, 8, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Remove 1 O → Ethane (C₂H₆)', target: { C: 2, H: 6 } }
      ]
    },
    {
      id: 'ethane',
      name: 'Ethane',
      commonName: 'Natural Gas Hydrocarbon',
      formula: 'C₂H₆',
      composition: { C: 2, H: 6 },
      bondType: 'Nonpolar Covalent',
      deltaEN: 0.35,
      polarity: 'Nonpolar',
      state: 'Gas at 25°C',
      bondExplanation:
        'Two Carbon atoms join via a single covalent C–C bond, while each Carbon completes its four bonds with three Hydrogen atoms.',
      funFact:
        'Ethane is the second-simplest alkane after Methane and is heated in steam crackers to make Ethylene (C₂H₄) for recyclable plastics.',
      structure: {
        nodes: [
          { sym: 'C', x: -0.48, y: 0 },
          { sym: 'C', x: 0.48, y: 0 },
          { sym: 'H', x: -1.12, y: -0.58 },
          { sym: 'H', x: -1.20, y: 0.10 },
          { sym: 'H', x: -0.76, y: 0.78 },
          { sym: 'H', x: 1.12, y: -0.58 },
          { sym: 'H', x: 1.20, y: 0.10 },
          { sym: 'H', x: 0.76, y: 0.78 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [0, 4, 1, 'covalent'],
          [1, 5, 1, 'covalent'],
          [1, 6, 1, 'covalent'],
          [1, 7, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Remove 2 H → Ethylene (C₂H₄)', target: { C: 2, H: 4 } },
        { label: 'Add 1 O → Ethanol (C₂H₅OH)', target: { C: 2, H: 6, O: 1 } }
      ]
    },
    {
      id: 'formic-acid',
      name: 'Formic Acid',
      commonName: 'Methanoic Acid (Ant Venom)',
      formula: 'HCOOH',
      composition: { C: 1, H: 2, O: 2 },
      bondType: 'Polar Covalent',
      deltaEN: 1.24,
      polarity: 'Polar',
      state: 'Liquid at 25°C',
      bondExplanation:
        'Carbon shares a double covalent bond with one Oxygen, a single bond with Hydrogen, and a single bond to an –OH hydroxyl group.',
      funFact:
        'Its name comes from Latin “formica” (ant) — wood ants and stinging nettles spray formic acid as a natural chemical defense!',
      structure: {
        nodes: [
          { sym: 'H', x: -0.96, y: 0.20 },
          { sym: 'C', x: -0.10, y: 0.06 },
          { sym: 'O', x: -0.10, y: -0.82, lonePairs: 2 },
          { sym: 'O', x: 0.74, y: 0.42, lonePairs: 2 },
          { sym: 'H', x: 1.32, y: -0.02 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [1, 2, 2, 'covalent'],
          [1, 3, 1, 'covalent'],
          [3, 4, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Remove 1 O → Formaldehyde (CH₂O)', target: { C: 1, H: 2, O: 1 } }
      ]
    },
    {
      id: 'carbonic-acid',
      name: 'Carbonic Acid',
      commonName: 'Sparkling Water Acid',
      formula: 'H₂CO₃',
      composition: { H: 2, C: 1, O: 3 },
      bondType: 'Polar Covalent',
      deltaEN: 1.24,
      polarity: 'Polar',
      state: 'Aqueous Solution',
      bondExplanation:
        'Carbon forms one C=O double bond and two single bonds to –OH groups, created whenever CO₂ dissolves into water.',
      funFact:
        'Carbonic acid gives sparkling water and soda their pleasant crisp fizz — and slowly carves limestone caves underground over millennia!',
      structure: {
        nodes: [
          { sym: 'C', x: 0, y: 0.04 },
          { sym: 'O', x: 0, y: -0.82, lonePairs: 2 },
          { sym: 'O', x: -0.78, y: 0.44, lonePairs: 2 },
          { sym: 'O', x: 0.78, y: 0.44, lonePairs: 2 },
          { sym: 'H', x: -1.36, y: 0.02 },
          { sym: 'H', x: 1.36, y: 0.02 }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [2, 4, 1, 'covalent'],
          [3, 5, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Swap 1 H with Na → Baking Soda (NaHCO₃)', target: { Na: 1, H: 1, C: 1, O: 3 } }
      ]
    },
    {
      id: 'nitric-acid',
      name: 'Nitric Acid',
      commonName: 'Aqua Fortis',
      formula: 'HNO₃',
      composition: { H: 1, N: 1, O: 3 },
      bondType: 'Polar Covalent',
      deltaEN: 1.24,
      polarity: 'Polar',
      state: 'Liquid at 25°C',
      bondExplanation:
        'Central Nitrogen bonds covalently to three Oxygens (sharing resonance double-bond character) with one acidic Hydrogen attached to an Oxygen.',
      funFact:
        'Alchemists called nitric acid “aqua fortis” (strong water) because it dissolves silver and copper, and today it produces nitrogen fertilizers.',
      structure: {
        nodes: [
          { sym: 'N', x: 0, y: 0 },
          { sym: 'O', x: 0, y: -0.84, lonePairs: 2 },
          { sym: 'O', x: -0.80, y: 0.45, lonePairs: 3 },
          { sym: 'O', x: 0.78, y: 0.45, lonePairs: 2 },
          { sym: 'H', x: 1.38, y: 0.05 }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [3, 4, 1, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'phosphoric-acid',
      name: 'Phosphoric Acid',
      commonName: 'Cola Acidulant',
      formula: 'H₃PO₄',
      composition: { H: 3, P: 1, O: 4 },
      bondType: 'Polar Covalent',
      deltaEN: 1.25,
      polarity: 'Polar',
      state: 'Syrupy Liquid / Solid',
      bondExplanation:
        'Central Phosphorus forms one P=O double bond and three single covalent bonds to –OH groups, allowing it to donate up to three H⁺ protons.',
      funFact:
        'Tiny food-grade amounts give colas their tart bite, and phosphate groups from H₃PO₄ form the structural backbone of DNA!',
      structure: {
        nodes: [
          { sym: 'P', x: 0, y: 0 },
          { sym: 'O', x: 0, y: -0.82, lonePairs: 2 },
          { sym: 'O', x: -0.82, y: 0, lonePairs: 2 },
          { sym: 'O', x: 0.82, y: 0, lonePairs: 2 },
          { sym: 'O', x: 0, y: 0.80, lonePairs: 2 },
          { sym: 'H', x: -1.42, y: 0.35 },
          { sym: 'H', x: 1.42, y: 0.35 },
          { sym: 'H', x: 0.62, y: 0.92 }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [0, 4, 1, 'covalent'],
          [2, 5, 1, 'covalent'],
          [3, 6, 1, 'covalent'],
          [4, 7, 1, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'hydrogen-bromide',
      name: 'Hydrogen Bromide',
      commonName: 'Hydrobromic Acid (aqueous)',
      formula: 'HBr',
      composition: { H: 1, Br: 1 },
      bondType: 'Polar Covalent',
      deltaEN: 0.76,
      polarity: 'Polar',
      state: 'Gas at 25°C',
      bondExplanation:
        'Hydrogen shares one electron pair with Bromine in a polar single covalent bond (H–Br) that dissociates cleanly into a strong acid in water.',
      funFact:
        'Chemists use HBr extensively to add bromine atoms onto organic molecules when synthesizing medicines and flame retardants.',
      structure: {
        nodes: [
          { sym: 'H', x: -0.62, y: 0, delta: 'δ⁺' },
          { sym: 'Br', x: 0.62, y: 0, lonePairs: 3, delta: 'δ⁻' }
        ],
        bonds: [[0, 1, 1, 'covalent']]
      },
      transforms: [
        { label: 'Swap Br with Cl → Hydrochloric Acid (HCl)', target: { H: 1, Cl: 1 } }
      ]
    },
    {
      id: 'hydrogen-iodide',
      name: 'Hydrogen Iodide',
      commonName: 'Hydroiodic Acid (aqueous)',
      formula: 'HI',
      composition: { H: 1, I: 1 },
      bondType: 'Slightly Polar Covalent',
      deltaEN: 0.46,
      polarity: 'Slightly Polar',
      state: 'Gas at 25°C',
      bondExplanation:
        'Hydrogen and Iodine share a single covalent electron pair (H–I); because Iodine is large, the bond breaks easily in water, making HI an extraordinarily strong acid.',
      funFact:
        'Hydroiodic acid is actually an even stronger acid in water than hydrochloric acid (HCl) because its longer H–I bond releases H⁺ more easily!',
      structure: {
        nodes: [
          { sym: 'H', x: -0.64, y: 0, delta: 'δ⁺' },
          { sym: 'I', x: 0.64, y: 0, lonePairs: 3, delta: 'δ⁻' }
        ],
        bonds: [[0, 1, 1, 'covalent']]
      },
      transforms: [
        { label: 'Swap H with K → Potassium Iodide (KI)', target: { K: 1, I: 1 } }
      ]
    },
    {
      id: 'bromine-liquid',
      name: 'Bromine',
      commonName: 'Dibromine',
      formula: 'Br₂',
      composition: { Br: 2 },
      bondType: 'Nonpolar Covalent',
      deltaEN: 0.0,
      polarity: 'Nonpolar',
      state: 'Red-Brown Liquid at 25°C',
      bondExplanation:
        'Two identical Bromine atoms share one pair of electrons equally in a nonpolar single covalent bond (Br–Br).',
      funFact:
        'Bromine is the ONLY nonmetal element that is a liquid at standard room temperature — along with Mercury, the only two liquid elements!',
      structure: {
        nodes: [
          { sym: 'Br', x: -0.62, y: 0, lonePairs: 3 },
          { sym: 'Br', x: 0.62, y: 0, lonePairs: 3 }
        ],
        bonds: [[0, 1, 1, 'covalent']]
      },
      transforms: [
        { label: 'Swap 1 Br with K → Potassium Bromide (KBr)', target: { K: 1, Br: 1 } }
      ]
    },
    {
      id: 'iodine-solid',
      name: 'Iodine',
      commonName: 'Diiodine Crystal',
      formula: 'I₂',
      composition: { I: 2 },
      bondType: 'Nonpolar Covalent',
      deltaEN: 0.0,
      polarity: 'Nonpolar',
      state: 'Dark Violet Solid at 25°C',
      bondExplanation:
        'Two Iodine atoms share one pair of valence electrons evenly in a single covalent bond (I–I), with weak dispersion forces holding the heavy molecules together as shiny crystals.',
      funFact:
        'When gently warmed, solid iodine turns straight into a dazzling royal-purple vapor (sublimation), and iodine turns starch deep blue-black!',
      structure: {
        nodes: [
          { sym: 'I', x: -0.64, y: 0, lonePairs: 3 },
          { sym: 'I', x: 0.64, y: 0, lonePairs: 3 }
        ],
        bonds: [[0, 1, 1, 'covalent']]
      },
      transforms: [
        { label: 'Swap 1 I with K → Potassium Iodide (KI)', target: { K: 1, I: 1 } }
      ]
    },
    {
      id: 'sodium-hypochlorite',
      name: 'Sodium Hypochlorite',
      commonName: 'Household Bleach',
      formula: 'NaClO',
      composition: { Na: 1, Cl: 1, O: 1 },
      bondType: 'Ionic + Covalent',
      deltaEN: 2.51,
      polarity: 'Ionic Salt',
      state: 'Aqueous Solution',
      bondExplanation:
        'A Sodium ion (Na⁺) bonds ionically to a covalently joined hypochlorite ion (ClO⁻), whose reactive oxygen breaks apart stain molecules and germs.',
      funFact:
        'Household bleach is a dilute solution of Sodium Hypochlorite in water — it whitens fabrics by breaking the light-absorbing double bonds inside stains.',
      structure: {
        nodes: [
          { sym: 'Na', x: -0.96, y: 0, charge: '+' },
          { sym: 'O', x: 0.05, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'Cl', x: 0.96, y: 0, lonePairs: 3 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [1, 2, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Remove O → Table Salt (NaCl)', target: { Na: 1, Cl: 1 } }
      ]
    },
    {
      id: 'potassium-hydroxide',
      name: 'Potassium Hydroxide',
      commonName: 'Caustic Potash',
      formula: 'KOH',
      composition: { K: 1, O: 1, H: 1 },
      bondType: 'Ionic + Polar Covalent',
      deltaEN: 2.62,
      polarity: 'Ionic',
      state: 'White Solid at 25°C',
      bondExplanation:
        'Potassium donates an electron to become K⁺, pairing ionically with a covalently bonded hydroxide ion (OH⁻).',
      funFact:
        'KOH is the alkaline electrolyte inside everyday AA/AAA alkaline batteries and is used to make soft liquid soaps!',
      structure: {
        nodes: [
          { sym: 'K', x: -0.95, y: 0, charge: '+' },
          { sym: 'O', x: 0.12, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'H', x: 0.95, y: 0 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [1, 2, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Swap K with Na → Sodium Hydroxide (NaOH)', target: { Na: 1, O: 1, H: 1 } }
      ]
    },
    {
      id: 'lithium-hydroxide',
      name: 'Lithium Hydroxide',
      commonName: 'Spacecraft Air Scrubber',
      formula: 'LiOH',
      composition: { Li: 1, O: 1, H: 1 },
      bondType: 'Ionic + Polar Covalent',
      deltaEN: 2.46,
      polarity: 'Ionic',
      state: 'White Solid at 25°C',
      bondExplanation:
        'Tiny Lithium ions (Li⁺) bond ionically with covalent hydroxide ions (OH⁻) to create an ultra-lightweight alkaline compound.',
      funFact:
        'Because Lithium is so light, NASA packed LiOH canisters aboard Apollo spacecraft (famously saved Apollo 13!) to absorb astronauts’ exhaled CO₂!',
      structure: {
        nodes: [
          { sym: 'Li', x: -0.92, y: 0, charge: '+' },
          { sym: 'O', x: 0.12, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'H', x: 0.94, y: 0 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [1, 2, 1, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'magnesium-chloride',
      name: 'Magnesium Chloride',
      commonName: 'Sea Salt Mineral / Nigari',
      formula: 'MgCl₂',
      composition: { Mg: 1, Cl: 2 },
      bondType: 'Ionic',
      deltaEN: 1.85,
      polarity: 'Ionic',
      state: 'White Crystalline Solid',
      bondExplanation:
        'Magnesium transfers its 2 valence electrons — one to each of two Chlorine atoms — forming Mg²⁺ and two Cl⁻ ions bound ionically.',
      funFact:
        'Extracted from seawater as “nigari”, Magnesium Chloride is the traditional mineral coagulant that turns soy milk into silky tofu!',
      structure: {
        nodes: [
          { sym: 'Mg', x: 0, y: 0, charge: '2+' },
          { sym: 'Cl', x: -0.95, y: 0, charge: '−', lonePairs: 4 },
          { sym: 'Cl', x: 0.95, y: 0, charge: '−', lonePairs: 4 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [0, 2, 1, 'ionic']
        ]
      },
      transforms: [
        { label: 'Swap Mg with Ca → Calcium Chloride (CaCl₂)', target: { Ca: 1, Cl: 2 } }
      ]
    },
    {
      id: 'magnesium-hydroxide',
      name: 'Magnesium Hydroxide',
      commonName: 'Milk of Magnesia',
      formula: 'Mg(OH)₂',
      composition: { Mg: 1, O: 2, H: 2 },
      bondType: 'Ionic + Polar Covalent',
      deltaEN: 2.13,
      polarity: 'Ionic',
      state: 'White Solid at 25°C',
      bondExplanation:
        'One Mg²⁺ cation bonds ionically with two covalent hydroxide (OH⁻) ions to balance charge.',
      funFact:
        'Suspended in water, it looks creamy white (“Milk of Magnesia”) and safely neutralizes excess stomach acid (HCl) as a gentle antacid.',
      structure: {
        nodes: [
          { sym: 'H', x: -1.45, y: 0 },
          { sym: 'O', x: -0.78, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'Mg', x: 0, y: 0, charge: '2+' },
          { sym: 'O', x: 0.78, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'H', x: 1.45, y: 0 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [1, 2, 1, 'ionic'],
          [2, 3, 1, 'ionic'],
          [3, 4, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Swap Mg with Ca → Calcium Hydroxide (Ca(OH)₂)', target: { Ca: 1, O: 2, H: 2 } }
      ]
    },
    {
      id: 'calcium-hydroxide',
      name: 'Calcium Hydroxide',
      commonName: 'Slaked Lime / Limewater',
      formula: 'Ca(OH)₂',
      composition: { Ca: 1, O: 2, H: 2 },
      bondType: 'Ionic + Polar Covalent',
      deltaEN: 2.44,
      polarity: 'Ionic',
      state: 'White Powder at 25°C',
      bondExplanation:
        'A Calcium ion (Ca²⁺) bonds ionically to two covalent hydroxide (OH⁻) groups.',
      funFact:
        'Bubble your breath (CO₂) into clear limewater and it magically turns milky white as solid chalk (CaCO₃) precipitates out — a classic lab test for CO₂!',
      structure: {
        nodes: [
          { sym: 'H', x: -1.45, y: 0 },
          { sym: 'O', x: -0.78, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'Ca', x: 0, y: 0, charge: '2+' },
          { sym: 'O', x: 0.78, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'H', x: 1.45, y: 0 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [1, 2, 1, 'ionic'],
          [2, 3, 1, 'ionic'],
          [3, 4, 1, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'sodium-oxide',
      name: 'Sodium Oxide',
      commonName: 'Disodium Oxide',
      formula: 'Na₂O',
      composition: { Na: 2, O: 1 },
      bondType: 'Ionic',
      deltaEN: 2.51,
      polarity: 'Ionic',
      state: 'White Solid at 25°C',
      bondExplanation:
        'Two Sodium atoms each transfer 1 valence electron to a single Oxygen atom, producing two Na⁺ cations and one O²⁻ oxide anion.',
      funFact:
        'Sodium oxide reacts rapidly with water to make Sodium Hydroxide (NaOH) and is a key flux ingredient in soda-lime glass and ceramic glazes.',
      structure: {
        nodes: [
          { sym: 'Na', x: -0.95, y: 0, charge: '+' },
          { sym: 'O', x: 0, y: 0, charge: '2−', lonePairs: 4 },
          { sym: 'Na', x: 0.95, y: 0, charge: '+' }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [1, 2, 1, 'ionic']
        ]
      },
      transforms: [
        { label: 'Swap Na with K → Potassium Oxide (K₂O)', target: { K: 2, O: 1 } }
      ]
    },
    {
      id: 'lithium-oxide',
      name: 'Lithium Oxide',
      commonName: 'Lithia',
      formula: 'Li₂O',
      composition: { Li: 2, O: 1 },
      bondType: 'Ionic',
      deltaEN: 2.46,
      polarity: 'Ionic',
      state: 'White Solid at 25°C',
      bondExplanation:
        'Two Lithium atoms donate one electron each to Oxygen, creating compact Li⁺ ions bonded ionically to O²⁻.',
      funFact:
        'Ceramists add Lithium Oxide to pottery glazes to produce vivid blue colors with copper and to make thermal-shock-proof cookware.',
      structure: {
        nodes: [
          { sym: 'Li', x: -0.92, y: 0, charge: '+' },
          { sym: 'O', x: 0, y: 0, charge: '2−', lonePairs: 4 },
          { sym: 'Li', x: 0.92, y: 0, charge: '+' }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [1, 2, 1, 'ionic']
        ]
      },
      transforms: []
    },
    {
      id: 'potassium-oxide',
      name: 'Potassium Oxide',
      commonName: 'Potash Oxide',
      formula: 'K₂O',
      composition: { K: 2, O: 1 },
      bondType: 'Ionic',
      deltaEN: 2.62,
      polarity: 'Ionic',
      state: 'Pale Yellow Solid',
      bondExplanation:
        'Two Potassium atoms transfer one valence electron each to Oxygen, forming two K⁺ ions and one O²⁻ ion held by strong ionic attraction.',
      funFact:
        'Agricultural fertilizers measure their potassium nutrient content in “K₂O equivalents” (the third number on an N-P-K fertilizer bag)!',
      structure: {
        nodes: [
          { sym: 'K', x: -0.95, y: 0, charge: '+' },
          { sym: 'O', x: 0, y: 0, charge: '2−', lonePairs: 4 },
          { sym: 'K', x: 0.95, y: 0, charge: '+' }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [1, 2, 1, 'ionic']
        ]
      },
      transforms: []
    },
    {
      id: 'potassium-bromide',
      name: 'Potassium Bromide',
      commonName: 'Optical Salt Crystal',
      formula: 'KBr',
      composition: { K: 1, Br: 1 },
      bondType: 'Ionic',
      deltaEN: 2.14,
      polarity: 'Ionic',
      state: 'White Crystalline Solid',
      bondExplanation:
        'Potassium transfers its single valence electron to Bromine, forming K⁺ and Br⁻ ions in a cubic ionic lattice.',
      funFact:
        'Because KBr crystals are completely transparent to infrared light, chemists press sample powders into clear KBr pellets for infrared spectroscopy!',
      structure: {
        nodes: [
          { sym: 'K', x: -0.68, y: 0, charge: '+' },
          { sym: 'Br', x: 0.68, y: 0, charge: '−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 1, 'ionic']]
      },
      transforms: [
        { label: 'Swap K with Na → Sodium Bromide (NaBr)', target: { Na: 1, Br: 1 } }
      ]
    },
    {
      id: 'sodium-bromide',
      name: 'Sodium Bromide',
      commonName: 'Halide Salt',
      formula: 'NaBr',
      composition: { Na: 1, Br: 1 },
      bondType: 'Ionic',
      deltaEN: 2.03,
      polarity: 'Ionic',
      state: 'White Crystalline Solid',
      bondExplanation:
        'Sodium loses 1 outer electron to Bromine, producing positively charged Na⁺ and negatively charged Br⁻ ions bonded electrostatically.',
      funFact:
        'Sodium Bromide is commonly used as a chlorine-free sanitizer in hot tubs and spas because bromine stays effective in warm water.',
      structure: {
        nodes: [
          { sym: 'Na', x: -0.68, y: 0, charge: '+' },
          { sym: 'Br', x: 0.68, y: 0, charge: '−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 1, 'ionic']]
      },
      transforms: []
    },
    {
      id: 'silver-chloride',
      name: 'Silver Chloride',
      commonName: 'Photochromic Salt',
      formula: 'AgCl',
      composition: { Ag: 1, Cl: 1 },
      bondType: 'Ionic',
      deltaEN: 1.23,
      polarity: 'Ionic Solid',
      state: 'White Solid at 25°C',
      bondExplanation:
        'Silver donates 1 valence electron to Chlorine, forming an insoluble crystal lattice of Ag⁺ and Cl⁻ ions.',
      funFact:
        'Silver Chloride darkens rapidly in sunlight as light turns Ag⁺ into metallic silver — the chemistry behind classic photo film and transition sunglasses!',
      structure: {
        nodes: [
          { sym: 'Ag', x: -0.68, y: 0, charge: '+' },
          { sym: 'Cl', x: 0.68, y: 0, charge: '−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 1, 'ionic']]
      },
      transforms: []
    },
    {
      id: 'copper-oxide',
      name: 'Copper(II) Oxide',
      commonName: 'Tenorite',
      formula: 'CuO',
      composition: { Cu: 1, O: 1 },
      bondType: 'Ionic',
      deltaEN: 1.54,
      polarity: 'Ionic Solid',
      state: 'Black Solid at 25°C',
      bondExplanation:
        'Copper transfers 2 electrons to Oxygen, forming Cu²⁺ and O²⁻ ions packed into a dark semiconductor oxide crystal.',
      funFact:
        'Copper(II) oxide creates rich turquoise, green, and ruby-red glazes on ceramics and forms the black tarnish on heated copper wires.',
      structure: {
        nodes: [
          { sym: 'Cu', x: -0.68, y: 0, charge: '2+' },
          { sym: 'O', x: 0.68, y: 0, charge: '2−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 2, 'ionic']]
      },
      transforms: []
    },
    {
      id: 'zinc-oxide',
      name: 'Zinc Oxide',
      commonName: 'Mineral Sunscreen',
      formula: 'ZnO',
      composition: { Zn: 1, O: 1 },
      bondType: 'Ionic (with Covalent Character)',
      deltaEN: 1.79,
      polarity: 'Ionic Solid',
      state: 'White Powder at 25°C',
      bondExplanation:
        'Zinc donates its 2 outer valence electrons to Oxygen, forming Zn²⁺ and O²⁻ ions in a UV-absorbing crystal lattice.',
      funFact:
        'Zinc Oxide blocks both UV-A and UV-B sunlight safely on skin — making it the hero ingredient in reef-safe mineral sunscreens and soothing ointments!',
      structure: {
        nodes: [
          { sym: 'Zn', x: -0.68, y: 0, charge: '2+' },
          { sym: 'O', x: 0.68, y: 0, charge: '2−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 2, 'ionic']]
      },
      transforms: []
    },
    {
      id: 'titanium-dioxide',
      name: 'Titanium Dioxide',
      commonName: 'Titanium White Pigment',
      formula: 'TiO₂',
      composition: { Ti: 1, O: 2 },
      bondType: 'Ionic / Polar Covalent',
      deltaEN: 1.90,
      polarity: 'Ionic Network',
      state: 'Brilliant White Solid',
      bondExplanation:
        'Titanium transfers four valence electrons (Ti⁴⁺) balanced by two Oxide ions (2 × O²⁻) in a remarkably bright, stable crystal lattice.',
      funFact:
        'Titanium Dioxide scatters visible light so brilliantly that it is the main white pigment in house paint, paper, toothpaste, and spacecraft coatings!',
      structure: {
        nodes: [
          { sym: 'O', x: -0.95, y: 0, charge: '2−', lonePairs: 4 },
          { sym: 'Ti', x: 0, y: 0, charge: '4+' },
          { sym: 'O', x: 0.95, y: 0, charge: '2−', lonePairs: 4 }
        ],
        bonds: [
          [0, 1, 2, 'ionic'],
          [1, 2, 2, 'ionic']
        ]
      },
      transforms: []
    },
    {
      id: 'iron-sulfide',
      name: 'Iron(II) Sulfide',
      commonName: 'Troilite',
      formula: 'FeS',
      composition: { Fe: 1, S: 1 },
      bondType: 'Ionic',
      deltaEN: 0.75,
      polarity: 'Ionic Solid',
      state: 'Dark Gray-Black Solid',
      bondExplanation:
        'Iron transfers 2 valence electrons to Sulfur, creating Fe²⁺ and S²⁻ ions held together in a dark metallic-luster mineral.',
      funFact:
        'Heating iron filings with yellow sulfur powder creates a glowing exothermic reaction into non-magnetic FeS — and troilite is commonly found inside meteorites!',
      structure: {
        nodes: [
          { sym: 'Fe', x: -0.68, y: 0, charge: '2+' },
          { sym: 'S', x: 0.68, y: 0, charge: '2−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 2, 'ionic']]
      },
      transforms: [
        { label: 'Add 1 S → Fool’s Gold / Pyrite (FeS₂)', target: { Fe: 1, S: 2 } }
      ]
    },
    {
      id: 'pyrite',
      name: 'Iron Disulfide',
      commonName: 'Pyrite (Fool’s Gold)',
      formula: 'FeS₂',
      composition: { Fe: 1, S: 2 },
      bondType: 'Ionic + Covalent',
      deltaEN: 0.75,
      polarity: 'Ionic Crystal',
      state: 'Brassy Gold Solid',
      bondExplanation:
        'An Iron(II) cation (Fe²⁺) pairs ionically with a covalently bonded disulfide dumbbell (S₂²⁻), forming natural mirror-shiny golden cubes.',
      funFact:
        'Pyrite tricked countless gold rush prospectors as “Fool’s Gold” — and its name comes from Greek “pyr” (fire) because striking it with steel throws sparks!',
      structure: {
        nodes: [
          { sym: 'Fe', x: -0.82, y: 0, charge: '2+' },
          { sym: 'S', x: 0.14, y: -0.45, charge: '−' },
          { sym: 'S', x: 0.14, y: 0.45, charge: '−' }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [0, 2, 1, 'ionic'],
          [1, 2, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Remove 1 S → Iron(II) Sulfide (FeS)', target: { Fe: 1, S: 1 } }
      ]
    },
    {
      id: 'boron-trifluoride',
      name: 'Boron Trifluoride',
      commonName: 'Lewis Acid Gas',
      formula: 'BF₃',
      composition: { B: 1, F: 3 },
      bondType: 'Polar Covalent Bonds (Nonpolar Molecule)',
      deltaEN: 1.94,
      polarity: 'Nonpolar',
      state: 'Gas at 25°C',
      bondExplanation:
        'Boron uses all 3 of its valence electrons to form three symmetric single covalent bonds with Fluorine, leaving an open electron-hungry orbital.',
      funFact:
        'BF₃ is a classic textbook exception to the octet rule (Boron is stable here with just 6 shared electrons) and is used in neutron radiation detectors!',
      structure: {
        nodes: [
          { sym: 'B', x: 0, y: 0 },
          { sym: 'F', x: 0, y: -0.90, lonePairs: 3 },
          { sym: 'F', x: -0.80, y: 0.48, lonePairs: 3 },
          { sym: 'F', x: 0.80, y: 0.48, lonePairs: 3 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'sulfur-hexafluoride',
      name: 'Sulfur Hexafluoride',
      commonName: 'Heavy Insulator Gas',
      formula: 'SF₆',
      composition: { S: 1, F: 6 },
      bondType: 'Polar Covalent Bonds (Nonpolar Molecule)',
      deltaEN: 1.40,
      polarity: 'Nonpolar',
      state: 'Dense Gas at 25°C',
      bondExplanation:
        'Central Sulfur shares all 6 valence electrons symmetrically with six surrounding Fluorine atoms via six single covalent bonds.',
      funFact:
        'SF₆ is five times denser than air — you can literally float an aluminum-foil boat on an invisible tank of SF₆, and sound travels so slowly through it that it deepens voices (the opposite of Helium)!',
      structure: {
        nodes: [
          { sym: 'S', x: 0, y: 0 },
          { sym: 'F', x: 0, y: -0.90, lonePairs: 3 },
          { sym: 'F', x: 0, y: 0.90, lonePairs: 3 },
          { sym: 'F', x: -0.92, y: -0.42, lonePairs: 3 },
          { sym: 'F', x: 0.92, y: -0.42, lonePairs: 3 },
          { sym: 'F', x: -0.92, y: 0.42, lonePairs: 3 },
          { sym: 'F', x: 0.92, y: 0.42, lonePairs: 3 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [0, 4, 1, 'covalent'],
          [0, 5, 1, 'covalent'],
          [0, 6, 1, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'carbon-tetrachloride',
      name: 'Carbon Tetrachloride',
      commonName: 'Tetrachloromethane',
      formula: 'CCl₄',
      composition: { C: 1, Cl: 4 },
      bondType: 'Polar Covalent Bonds (Nonpolar Molecule)',
      deltaEN: 0.61,
      polarity: 'Nonpolar',
      state: 'Dense Liquid at 25°C',
      bondExplanation:
        'Carbon shares four symmetric single covalent bonds with four Chlorine atoms so all four dipoles cancel evenly.',
      funFact:
        'CCl₄ is completely non-flammable and was once filled into vintage glass-bulb fire extinguishers before safer alternatives replaced it.',
      structure: {
        nodes: [
          { sym: 'C', x: 0, y: 0 },
          { sym: 'Cl', x: 0, y: -0.88, lonePairs: 3 },
          { sym: 'Cl', x: 0.88, y: 0, lonePairs: 3 },
          { sym: 'Cl', x: -0.88, y: 0, lonePairs: 3 },
          { sym: 'Cl', x: 0, y: 0.88, lonePairs: 3 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [0, 4, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Swap 1 Cl with H → Chloroform (CHCl₃)', target: { C: 1, H: 1, Cl: 3 } }
      ]
    },
    {
      id: 'chloroform',
      name: 'Chloroform',
      commonName: 'Trichloromethane',
      formula: 'CHCl₃',
      composition: { C: 1, H: 1, Cl: 3 },
      bondType: 'Polar Covalent',
      deltaEN: 0.61,
      polarity: 'Polar',
      state: 'Volatile Liquid at 25°C',
      bondExplanation:
        'Carbon bonds singly to three electronegative Chlorine atoms and one Hydrogen atom, breaking symmetry to make the molecule polar.',
      funFact:
        'In the 1800s chloroform was an early surgical anesthetic, and today it is an important industrial precursor for PTFE (Teflon) polymers.',
      structure: {
        nodes: [
          { sym: 'C', x: 0, y: 0 },
          { sym: 'H', x: 0, y: -0.86 },
          { sym: 'Cl', x: -0.86, y: 0.34, lonePairs: 3 },
          { sym: 'Cl', x: 0.86, y: 0.34, lonePairs: 3 },
          { sym: 'Cl', x: 0, y: 0.88, lonePairs: 3 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [0, 4, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Swap H with Cl → Carbon Tetrachloride (CCl₄)', target: { C: 1, Cl: 4 } }
      ]
    },
    {
      id: 'urea',
      name: 'Urea',
      commonName: 'Carbamide',
      formula: 'CH₄N₂O',
      composition: { C: 1, H: 4, N: 2, O: 1 },
      bondType: 'Polar Covalent',
      deltaEN: 0.89,
      polarity: 'Polar',
      state: 'White Solid at 25°C',
      bondExplanation:
        'Central Carbon forms a C=O double bond and two single covalent bonds to –NH₂ amine groups.',
      funFact:
        'In 1828 Friedrich Wöhler synthesized Urea from inorganic chemicals in a flask — proving organic molecules follow the exact same chemistry rules as all matter!',
      structure: {
        nodes: [
          { sym: 'C', x: 0, y: 0.08 },
          { sym: 'O', x: 0, y: -0.82, lonePairs: 2 },
          { sym: 'N', x: -0.82, y: 0.36, lonePairs: 1 },
          { sym: 'N', x: 0.82, y: 0.36, lonePairs: 1 },
          { sym: 'H', x: -1.42, y: -0.05 },
          { sym: 'H', x: -1.05, y: 0.92 },
          { sym: 'H', x: 1.42, y: -0.05 },
          { sym: 'H', x: 1.05, y: 0.92 }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [2, 4, 1, 'covalent'],
          [2, 5, 1, 'covalent'],
          [3, 6, 1, 'covalent'],
          [3, 7, 1, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'bronze-alloy',
      name: 'Bronze',
      commonName: 'Copper-Tin Metallic Alloy',
      formula: 'CuSn',
      composition: { Cu: 1, Sn: 1 },
      bondType: 'Metallic Bond (Alloy)',
      deltaEN: 0.06,
      polarity: 'Metallic Conductor',
      state: 'Warm Gold-Brown Solid',
      bondExplanation:
        'Copper and Tin share a delocalized sea of metallic valence electrons, creating a lattice far harder and more durable than pure copper.',
      funFact:
        'Mixing Tin into Copper revolutionized human tools, weapons, bells, and statues so dramatically that historians named an entire era the Bronze Age!',
      structure: {
        nodes: [
          { sym: 'Cu', x: -0.62, y: 0 },
          { sym: 'Sn', x: 0.62, y: 0 }
        ],
        bonds: [[0, 1, 1, 'metallic']]
      },
      transforms: [
        { label: 'Swap Sn with Zn → Brass (CuZn)', target: { Cu: 1, Zn: 1 } }
      ]
    },
    {
      id: 'carbon-steel',
      name: 'Carbon Steel',
      commonName: 'Iron-Carbon Structural Alloy',
      formula: 'FeC',
      composition: { Fe: 1, C: 1 },
      bondType: 'Metallic Alloy (Interstitial)',
      deltaEN: 0.72,
      polarity: 'Metallic Conductor',
      state: 'Silvery-Gray Solid',
      bondExplanation:
        'Tiny Carbon atoms nestle into the gaps between metallic-bonded Iron atoms, locking crystal planes from sliding and dramatically boosting strength.',
      funFact:
        'Adding even 0.2%–2% Carbon to Iron transforms a relatively soft metal into high-strength Steel used in skyscrapers, bridges, and railways!',
      structure: {
        nodes: [
          { sym: 'Fe', x: -0.62, y: 0 },
          { sym: 'C', x: 0.62, y: 0 }
        ],
        bonds: [[0, 1, 1, 'metallic']]
      },
      transforms: []
    },
    {
      id: 'silicon-carbide',
      name: 'Silicon Carbide',
      commonName: 'Moissanite / Carborundum',
      formula: 'SiC',
      composition: { Si: 1, C: 1 },
      bondType: 'Covalent Network',
      deltaEN: 0.65,
      polarity: 'Covalent Solid',
      state: 'Ultra-Hard Crystalline Solid',
      bondExplanation:
        'Silicon and Carbon (both Group 14 with 4 valence electrons) link into a continuous diamond-like 3D lattice of strong single covalent bonds.',
      funFact:
        'Nearly as hard as diamond (9.5 Mohs!), Silicon Carbide forms naturally in stardust and meteorites as sparkling moissanite gems and powers electric-vehicle chips!',
      structure: {
        nodes: [
          { sym: 'Si', x: -0.62, y: 0 },
          { sym: 'C', x: 0.62, y: 0 }
        ],
        bonds: [[0, 1, 1, 'covalent']]
      },
      transforms: []
    },

    // --- 20 MORE ICONIC COMPOUNDS (100 TOTAL!) ---
    {
      id: 'acetone',
      name: 'Acetone',
      commonName: 'Nail Polish Remover (Propanone)',
      formula: 'C₃H₆O',
      composition: { C: 3, H: 6, O: 1 },
      bondType: 'Polar Covalent',
      deltaEN: 0.89,
      polarity: 'Polar',
      state: 'Volatile Liquid at 25°C',
      bondExplanation:
        'A three-Carbon chain features a central Carbon double-bonded to Oxygen (C=O) and single-bonded to two outer methyl (–CH₃) groups.',
      funFact:
        'Acetone dissolves both polar and nonpolar substances, making it the go-to solvent for nail polish remover and rinsing chemistry glassware!',
      structure: {
        nodes: [
          { sym: 'C', x: -0.95, y: 0.25 },
          { sym: 'C', x: 0, y: 0.05 },
          { sym: 'C', x: 0.95, y: 0.25 },
          { sym: 'O', x: 0, y: -0.82, lonePairs: 2 },
          { sym: 'H', x: -1.55, y: -0.22 },
          { sym: 'H', x: -1.52, y: 0.72 },
          { sym: 'H', x: -0.82, y: 0.95 },
          { sym: 'H', x: 1.55, y: -0.22 },
          { sym: 'H', x: 1.52, y: 0.72 },
          { sym: 'H', x: 0.82, y: 0.95 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [1, 2, 1, 'covalent'],
          [1, 3, 2, 'covalent'],
          [0, 4, 1, 'covalent'],
          [0, 5, 1, 'covalent'],
          [0, 6, 1, 'covalent'],
          [2, 7, 1, 'covalent'],
          [2, 8, 1, 'covalent'],
          [2, 9, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Remove O → Propene (C₃H₆)', target: { C: 3, H: 6 } }
      ]
    },
    {
      id: 'propene',
      name: 'Propene',
      commonName: 'Propylene',
      formula: 'C₃H₆',
      composition: { C: 3, H: 6 },
      bondType: 'Nonpolar Covalent',
      deltaEN: 0.35,
      polarity: 'Nonpolar',
      state: 'Gas at 25°C',
      bondExplanation:
        'Three Carbon atoms form a chain with one C=C double covalent bond and one C–C single bond, surrounded by six Hydrogen atoms.',
      funFact:
        'Linking thousands of propene molecules end-to-end creates polypropylene (#5 plastic), used for reusable food containers, ropes, and medical syringes!',
      structure: {
        nodes: [
          { sym: 'C', x: -0.95, y: 0.12 },
          { sym: 'C', x: 0, y: -0.10 },
          { sym: 'C', x: 0.95, y: 0.18 },
          { sym: 'H', x: -1.52, y: -0.45 },
          { sym: 'H', x: -1.48, y: 0.70 },
          { sym: 'H', x: 0, y: -0.88 },
          { sym: 'H', x: 1.55, y: -0.30 },
          { sym: 'H', x: 1.50, y: 0.72 },
          { sym: 'H', x: 0.78, y: 0.92 }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [1, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [0, 4, 1, 'covalent'],
          [1, 5, 1, 'covalent'],
          [2, 6, 1, 'covalent'],
          [2, 7, 1, 'covalent'],
          [2, 8, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Add 1 O → Acetone (C₃H₆O)', target: { C: 3, H: 6, O: 1 } }
      ]
    },
    {
      id: 'glycine',
      name: 'Glycine',
      commonName: 'Simplest Amino Acid',
      formula: 'C₂H₅NO₂',
      composition: { C: 2, H: 5, N: 1, O: 2 },
      bondType: 'Polar Covalent',
      deltaEN: 1.24,
      polarity: 'Polar',
      state: 'Sweet White Crystal',
      bondExplanation:
        'A two-Carbon backbone connects a covalent amine group (–NH₂) on one side to a carboxylic acid group (–COOH) on the other.',
      funFact:
        'Glycine is the smallest of the 20 amino acids that build proteins in your body — and NASA’s Stardust probe even discovered Glycine inside a comet!',
      structure: {
        nodes: [
          { sym: 'N', x: -1.18, y: 0.12, lonePairs: 1 },
          { sym: 'C', x: -0.32, y: 0.05 },
          { sym: 'C', x: 0.52, y: 0.05 },
          { sym: 'O', x: 0.62, y: -0.82, lonePairs: 2 },
          { sym: 'O', x: 1.28, y: 0.48, lonePairs: 2 },
          { sym: 'H', x: -1.68, y: -0.35 },
          { sym: 'H', x: -1.55, y: 0.72 },
          { sym: 'H', x: -0.32, y: -0.78 },
          { sym: 'H', x: -0.32, y: 0.85 },
          { sym: 'H', x: 1.78, y: 0.05 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [1, 2, 1, 'covalent'],
          [2, 3, 2, 'covalent'],
          [2, 4, 1, 'covalent'],
          [0, 5, 1, 'covalent'],
          [0, 6, 1, 'covalent'],
          [1, 7, 1, 'covalent'],
          [1, 8, 1, 'covalent'],
          [4, 9, 1, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'hydrazine',
      name: 'Hydrazine',
      commonName: 'Spacecraft Thruster Fuel',
      formula: 'N₂H₄',
      composition: { N: 2, H: 4 },
      bondType: 'Polar Covalent',
      deltaEN: 0.84,
      polarity: 'Polar',
      state: 'Colorless Liquid at 25°C',
      bondExplanation:
        'Two Nitrogen atoms connect by a single N–N covalent bond, while each Nitrogen bonds to two Hydrogen atoms and keeps one lone electron pair.',
      funFact:
        'Hydrazine decomposes rapidly over an iridium catalyst to produce instant thrust — powering attitude thrusters on satellites and Mars landing probes!',
      structure: {
        nodes: [
          { sym: 'N', x: -0.45, y: 0, lonePairs: 1 },
          { sym: 'N', x: 0.45, y: 0, lonePairs: 1 },
          { sym: 'H', x: -1.08, y: -0.58 },
          { sym: 'H', x: -1.08, y: 0.58 },
          { sym: 'H', x: 1.08, y: -0.58 },
          { sym: 'H', x: 1.08, y: 0.58 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [1, 4, 1, 'covalent'],
          [1, 5, 1, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'boric-acid',
      name: 'Boric Acid',
      commonName: 'Hydrogen Borate',
      formula: 'H₃BO₃',
      composition: { H: 3, B: 1, O: 3 },
      bondType: 'Polar Covalent',
      deltaEN: 1.40,
      polarity: 'Polar',
      state: 'White Flaky Crystal',
      bondExplanation:
        'Central Boron shares its three valence electrons in single covalent bonds to three –OH hydroxyl groups.',
      funFact:
        'Burn a pinch of boric acid in alcohol and it glows vivid emerald green — it is also used in eye washes, flame retardants, and slime cross-linking!',
      structure: {
        nodes: [
          { sym: 'B', x: 0, y: 0 },
          { sym: 'O', x: 0, y: -0.78, lonePairs: 2 },
          { sym: 'O', x: -0.76, y: 0.44, lonePairs: 2 },
          { sym: 'O', x: 0.76, y: 0.44, lonePairs: 2 },
          { sym: 'H', x: 0.62, y: -0.96 },
          { sym: 'H', x: -1.35, y: 0.08 },
          { sym: 'H', x: 1.35, y: 0.08 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [1, 4, 1, 'covalent'],
          [2, 5, 1, 'covalent'],
          [3, 6, 1, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'sulfurous-acid',
      name: 'Sulfurous Acid',
      commonName: 'Aqueous Sulfur Dioxide',
      formula: 'H₂SO₃',
      composition: { H: 2, S: 1, O: 3 },
      bondType: 'Polar Covalent',
      deltaEN: 1.24,
      polarity: 'Polar',
      state: 'Aqueous Solution',
      bondExplanation:
        'Sulfur forms one double bond to Oxygen (S=O) and two single covalent bonds to –OH groups, leaving one lone pair on Sulfur.',
      funFact:
        'Forms naturally when volcanic Sulfur Dioxide (SO₂) dissolves into raindrops; its sulfite salts also keep dried fruit from browning!',
      structure: {
        nodes: [
          { sym: 'S', x: 0, y: 0.06, lonePairs: 1 },
          { sym: 'O', x: 0, y: -0.82, lonePairs: 2 },
          { sym: 'O', x: -0.82, y: 0.42, lonePairs: 2 },
          { sym: 'O', x: 0.82, y: 0.42, lonePairs: 2 },
          { sym: 'H', x: -1.42, y: 0.02 },
          { sym: 'H', x: 1.42, y: 0.02 }
        ],
        bonds: [
          [0, 1, 2, 'covalent'],
          [0, 2, 1, 'covalent'],
          [0, 3, 1, 'covalent'],
          [2, 4, 1, 'covalent'],
          [3, 5, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Add 1 O → Sulfuric Acid (H₂SO₄)', target: { H: 2, S: 1, O: 4 } }
      ]
    },
    {
      id: 'nitrous-acid',
      name: 'Nitrous Acid',
      commonName: 'Weak Nitrogen Acid',
      formula: 'HNO₂',
      composition: { H: 1, N: 1, O: 2 },
      bondType: 'Polar Covalent',
      deltaEN: 1.24,
      polarity: 'Polar',
      state: 'Pale Blue Solution',
      bondExplanation:
        'Central Nitrogen forms a double covalent bond to one Oxygen (N=O) and a single bond to an –OH group while retaining one lone pair.',
      funFact:
        'Chemists use freshly made nitrous acid to synthesize vivid azo dyes — and trace amounts help regulate nitric oxide chemistry in the upper atmosphere.',
      structure: {
        nodes: [
          { sym: 'H', x: -1.16, y: 0.34 },
          { sym: 'O', x: -0.45, y: -0.10, lonePairs: 2 },
          { sym: 'N', x: 0.36, y: 0.16, lonePairs: 1 },
          { sym: 'O', x: 1.12, y: -0.22, lonePairs: 2 }
        ],
        bonds: [
          [0, 1, 1, 'covalent'],
          [1, 2, 1, 'covalent'],
          [2, 3, 2, 'covalent']
        ]
      },
      transforms: [
        { label: 'Add 1 O → Nitric Acid (HNO₃)', target: { H: 1, N: 1, O: 3 } }
      ]
    },
    {
      id: 'sodium-sulfate',
      name: 'Sodium Sulfate',
      commonName: 'Glauber’s Salt',
      formula: 'Na₂SO₄',
      composition: { Na: 2, S: 1, O: 4 },
      bondType: 'Ionic + Covalent',
      deltaEN: 2.51,
      polarity: 'Ionic Salt',
      state: 'White Crystalline Solid',
      bondExplanation:
        'Two positive Sodium ions (Na⁺) bond ionically to a covalently bonded sulfate ion (SO₄²⁻).',
      funFact:
        'Used in powdered laundry detergents, paper pulping, and even thermal solar heat-storage packs because its hydrate absorbs and releases heat cleanly!',
      structure: {
        nodes: [
          { sym: 'Na', x: -1.42, y: 0, charge: '+' },
          { sym: 'O', x: -0.72, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'S', x: 0, y: 0 },
          { sym: 'O', x: 0, y: -0.82, lonePairs: 2 },
          { sym: 'O', x: 0, y: 0.82, lonePairs: 2 },
          { sym: 'O', x: 0.72, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'Na', x: 1.42, y: 0, charge: '+' }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [1, 2, 1, 'covalent'],
          [2, 3, 2, 'covalent'],
          [2, 4, 2, 'covalent'],
          [2, 5, 1, 'covalent'],
          [5, 6, 1, 'ionic']
        ]
      },
      transforms: [
        { label: 'Swap 2 Na with 2 H → Sulfuric Acid (H₂SO₄)', target: { H: 2, S: 1, O: 4 } }
      ]
    },
    {
      id: 'magnesium-sulfate',
      name: 'Magnesium Sulfate',
      commonName: 'Epsom Salt',
      formula: 'MgSO₄',
      composition: { Mg: 1, S: 1, O: 4 },
      bondType: 'Ionic + Covalent',
      deltaEN: 2.13,
      polarity: 'Ionic Salt',
      state: 'White Crystalline Solid',
      bondExplanation:
        'One doubly charged Magnesium ion (Mg²⁺) pairs ionically with a covalent sulfate ion (SO₄²⁻).',
      funFact:
        'Named after a bitter mineral spring in Epsom, England, Epsom salt is famous for relaxing bath soaks and helping tomato and rose plants grow lush green leaves!',
      structure: {
        nodes: [
          { sym: 'Mg', x: -1.28, y: 0, charge: '2+' },
          { sym: 'O', x: -0.45, y: -0.48, charge: '−', lonePairs: 3 },
          { sym: 'O', x: -0.45, y: 0.48, charge: '−', lonePairs: 3 },
          { sym: 'S', x: 0.35, y: 0 },
          { sym: 'O', x: 1.15, y: -0.48, lonePairs: 2 },
          { sym: 'O', x: 1.15, y: 0.48, lonePairs: 2 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [0, 2, 1, 'ionic'],
          [1, 3, 1, 'covalent'],
          [2, 3, 1, 'covalent'],
          [3, 4, 2, 'covalent'],
          [3, 5, 2, 'covalent']
        ]
      },
      transforms: [
        { label: 'Swap Mg with Ca → Gypsum (CaSO₄)', target: { Ca: 1, S: 1, O: 4 } },
        { label: 'Swap Mg with Cu → Copper Sulfate (CuSO₄)', target: { Cu: 1, S: 1, O: 4 } }
      ]
    },
    {
      id: 'calcium-sulfate',
      name: 'Calcium Sulfate',
      commonName: 'Gypsum / Plaster of Paris',
      formula: 'CaSO₄',
      composition: { Ca: 1, S: 1, O: 4 },
      bondType: 'Ionic + Covalent',
      deltaEN: 2.44,
      polarity: 'Ionic Salt',
      state: 'White Mineral Solid',
      bondExplanation:
        'A Calcium cation (Ca²⁺) bonds ionically to a covalent sulfate anion (SO₄²⁻), forming durable mineral crystals.',
      funFact:
        'Gypsum forms giant translucent selenite crystals up to 11 meters long in Mexico’s Cave of the Crystals, and makes drywall and medical casts!',
      structure: {
        nodes: [
          { sym: 'Ca', x: -1.28, y: 0, charge: '2+' },
          { sym: 'O', x: -0.45, y: -0.48, charge: '−', lonePairs: 3 },
          { sym: 'O', x: -0.45, y: 0.48, charge: '−', lonePairs: 3 },
          { sym: 'S', x: 0.35, y: 0 },
          { sym: 'O', x: 1.15, y: -0.48, lonePairs: 2 },
          { sym: 'O', x: 1.15, y: 0.48, lonePairs: 2 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [0, 2, 1, 'ionic'],
          [1, 3, 1, 'covalent'],
          [2, 3, 1, 'covalent'],
          [3, 4, 2, 'covalent'],
          [3, 5, 2, 'covalent']
        ]
      },
      transforms: [
        { label: 'Swap Ca with Mg → Epsom Salt (MgSO₄)', target: { Mg: 1, S: 1, O: 4 } }
      ]
    },
    {
      id: 'copper-sulfate',
      name: 'Copper(II) Sulfate',
      commonName: 'Blue Vitriol',
      formula: 'CuSO₄',
      composition: { Cu: 1, S: 1, O: 4 },
      bondType: 'Ionic + Covalent',
      deltaEN: 1.54,
      polarity: 'Ionic Salt',
      state: 'Bright Blue Crystal (hydrated)',
      bondExplanation:
        'A Copper(II) cation (Cu²⁺) pairs ionically with a covalent sulfate group (SO₄²⁻).',
      funFact:
        'Dry CuSO₄ is ghostly white, but add a single drop of water and it bursts into electric sapphire blue — making it a classic chemistry test for water!',
      structure: {
        nodes: [
          { sym: 'Cu', x: -1.28, y: 0, charge: '2+' },
          { sym: 'O', x: -0.45, y: -0.48, charge: '−', lonePairs: 3 },
          { sym: 'O', x: -0.45, y: 0.48, charge: '−', lonePairs: 3 },
          { sym: 'S', x: 0.35, y: 0 },
          { sym: 'O', x: 1.15, y: -0.48, lonePairs: 2 },
          { sym: 'O', x: 1.15, y: 0.48, lonePairs: 2 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [0, 2, 1, 'ionic'],
          [1, 3, 1, 'covalent'],
          [2, 3, 1, 'covalent'],
          [3, 4, 2, 'covalent'],
          [3, 5, 2, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'potassium-nitrate',
      name: 'Potassium Nitrate',
      commonName: 'Saltpeter',
      formula: 'KNO₃',
      composition: { K: 1, N: 1, O: 3 },
      bondType: 'Ionic + Covalent',
      deltaEN: 2.62,
      polarity: 'Ionic Salt',
      state: 'White Crystalline Solid',
      bondExplanation:
        'A Potassium ion (K⁺) bonds ionically to a flat, covalently bonded nitrate ion (NO₃⁻).',
      funFact:
        'Besides supplying plants with both potassium and nitrogen in fertilizers, KNO₃ is the active soothing ingredient inside sensitive-teeth toothpaste!',
      structure: {
        nodes: [
          { sym: 'K', x: -1.28, y: 0, charge: '+' },
          { sym: 'O', x: -0.42, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'N', x: 0.36, y: 0 },
          { sym: 'O', x: 1.12, y: -0.52, lonePairs: 2 },
          { sym: 'O', x: 1.12, y: 0.52, lonePairs: 2 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [1, 2, 1, 'covalent'],
          [2, 3, 2, 'covalent'],
          [2, 4, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Swap K with Na → Sodium Nitrate (NaNO₃)', target: { Na: 1, N: 1, O: 3 } },
        { label: 'Swap K with Ag → Silver Nitrate (AgNO₃)', target: { Ag: 1, N: 1, O: 3 } }
      ]
    },
    {
      id: 'sodium-nitrate',
      name: 'Sodium Nitrate',
      commonName: 'Chile Saltpeter',
      formula: 'NaNO₃',
      composition: { Na: 1, N: 1, O: 3 },
      bondType: 'Ionic + Covalent',
      deltaEN: 2.51,
      polarity: 'Ionic Salt',
      state: 'White Crystalline Solid',
      bondExplanation:
        'A Sodium cation (Na⁺) bonds electrostatically to a covalent nitrate anion (NO₃⁻).',
      funFact:
        'Vast natural deposits in Chile’s ultra-dry Atacama Desert supplied the world’s nitrogen fertilizer for a century — and today molten NaNO₃ stores heat in solar power towers!',
      structure: {
        nodes: [
          { sym: 'Na', x: -1.28, y: 0, charge: '+' },
          { sym: 'O', x: -0.42, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'N', x: 0.36, y: 0 },
          { sym: 'O', x: 1.12, y: -0.52, lonePairs: 2 },
          { sym: 'O', x: 1.12, y: 0.52, lonePairs: 2 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [1, 2, 1, 'covalent'],
          [2, 3, 2, 'covalent'],
          [2, 4, 1, 'covalent']
        ]
      },
      transforms: [
        { label: 'Swap Na with K → Potassium Nitrate (KNO₃)', target: { K: 1, N: 1, O: 3 } }
      ]
    },
    {
      id: 'potassium-permanganate',
      name: 'Potassium Permanganate',
      commonName: 'Condy’s Crystals',
      formula: 'KMnO₄',
      composition: { K: 1, Mn: 1, O: 4 },
      bondType: 'Ionic + Covalent',
      deltaEN: 2.62,
      polarity: 'Ionic Salt',
      state: 'Deep Purple Crystal',
      bondExplanation:
        'A Potassium ion (K⁺) pairs ionically with a tetrahedral permanganate ion (MnO₄⁻) where Manganese shares strong bonds with four Oxygens.',
      funFact:
        'Just a single tiny grain of KMnO₄ turns an entire bucket of water rich royal magenta — widely used to purify well water and remove iron stains!',
      structure: {
        nodes: [
          { sym: 'K', x: -1.35, y: 0, charge: '+' },
          { sym: 'O', x: -0.50, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'Mn', x: 0.30, y: 0 },
          { sym: 'O', x: 0.30, y: -0.82, lonePairs: 2 },
          { sym: 'O', x: 0.30, y: 0.82, lonePairs: 2 },
          { sym: 'O', x: 1.12, y: 0, lonePairs: 2 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [1, 2, 1, 'covalent'],
          [2, 3, 2, 'covalent'],
          [2, 4, 2, 'covalent'],
          [2, 5, 2, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'silver-nitrate',
      name: 'Silver Nitrate',
      commonName: 'Lunar Caustic',
      formula: 'AgNO₃',
      composition: { Ag: 1, N: 1, O: 3 },
      bondType: 'Ionic + Covalent',
      deltaEN: 1.51,
      polarity: 'Ionic Salt',
      state: 'Colorless Crystal',
      bondExplanation:
        'A Silver ion (Ag⁺) bonds ionically with a covalent nitrate ion (NO₃⁻), dissolving cleanly in water unlike Silver Chloride.',
      funFact:
        'Used in the famous Tollens “silver mirror” reaction that coats the inside of glass flasks and Christmas ornaments with a gleaming layer of real silver!',
      structure: {
        nodes: [
          { sym: 'Ag', x: -1.28, y: 0, charge: '+' },
          { sym: 'O', x: -0.42, y: 0, charge: '−', lonePairs: 3 },
          { sym: 'N', x: 0.36, y: 0 },
          { sym: 'O', x: 1.12, y: -0.52, lonePairs: 2 },
          { sym: 'O', x: 1.12, y: 0.52, lonePairs: 2 }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [1, 2, 1, 'covalent'],
          [2, 3, 2, 'covalent'],
          [2, 4, 1, 'covalent']
        ]
      },
      transforms: []
    },
    {
      id: 'silver-sulfide',
      name: 'Silver Sulfide',
      commonName: 'Silver Tarnish (Acanthite)',
      formula: 'Ag₂S',
      composition: { Ag: 2, S: 1 },
      bondType: 'Ionic / Polar Covalent',
      deltaEN: 0.65,
      polarity: 'Ionic Solid',
      state: 'Dark Black Solid',
      bondExplanation:
        'Two Silver ions (2 × Ag⁺) bond with one Sulfide ion (S²⁻) whenever silver reacts with trace hydrogen sulfide gas in the air.',
      funFact:
        'Silver Sulfide is the dark tarnish on antique spoons and jewelry — dipping tarnished silver in warm baking soda water touching aluminum foil reverses the chemistry right back to shiny silver!',
      structure: {
        nodes: [
          { sym: 'Ag', x: -0.95, y: 0, charge: '+' },
          { sym: 'S', x: 0, y: 0, charge: '2−', lonePairs: 4 },
          { sym: 'Ag', x: 0.95, y: 0, charge: '+' }
        ],
        bonds: [
          [0, 1, 1, 'ionic'],
          [1, 2, 1, 'ionic']
        ]
      },
      transforms: []
    },
    {
      id: 'lead-sulfide',
      name: 'Lead(II) Sulfide',
      commonName: 'Galena',
      formula: 'PbS',
      composition: { Pb: 1, S: 1 },
      bondType: 'Ionic (Semiconductor)',
      deltaEN: 0.25,
      polarity: 'Ionic Solid',
      state: 'Silvery-Gray Cubic Crystal',
      bondExplanation:
        'Lead(II) cations (Pb²⁺) and Sulfide anions (S²⁻) pack into a dense cubic semiconductor crystal with a mirror-like metallic sheen.',
      funFact:
        'In the early 1900s, touching a fine “cat’s whisker” wire to a natural Galena (PbS) crystal created the very first battery-free crystal radios!',
      structure: {
        nodes: [
          { sym: 'Pb', x: -0.68, y: 0, charge: '2+' },
          { sym: 'S', x: 0.68, y: 0, charge: '2−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 2, 'ionic']]
      },
      transforms: []
    },
    {
      id: 'mercury-sulfide',
      name: 'Mercury(II) Sulfide',
      commonName: 'Cinnabar / Vermilion',
      formula: 'HgS',
      composition: { Hg: 1, S: 1 },
      bondType: 'Polar Covalent / Ionic',
      deltaEN: 0.58,
      polarity: 'Covalent Solid',
      state: 'Bright Crimson Solid',
      bondExplanation:
        'Mercury and Sulfur link into tightly bound Hg–S spiral chains that strongly absorb blue-green light and reflect intense crimson red.',
      funFact:
        'Ground Cinnabar created the treasured crimson pigment Vermilion used in ancient Roman frescoes and Chinese lacquerware for thousands of years!',
      structure: {
        nodes: [
          { sym: 'Hg', x: -0.68, y: 0, charge: '2+' },
          { sym: 'S', x: 0.68, y: 0, charge: '2−', lonePairs: 4 }
        ],
        bonds: [[0, 1, 2, 'covalent']]
      },
      transforms: []
    },
    {
      id: 'manganese-dioxide',
      name: 'Manganese Dioxide',
      commonName: 'Pyrolusite (Battery Cathode)',
      formula: 'MnO₂',
      composition: { Mn: 1, O: 2 },
      bondType: 'Ionic / Polar Covalent',
      deltaEN: 1.89,
      polarity: 'Ionic Network',
      state: 'Black-Brown Solid',
      bondExplanation:
        'Manganese(IV) ions (Mn⁴⁺) balance two Oxide ions (2 × O²⁻) in a conductive crystal network.',
      funFact:
        'Manganese Dioxide is the dark powder packed inside standard AA/AAA alkaline batteries — and ancient cave painters used Pyrolusite to draw black outlines 30,000 years ago!',
      structure: {
        nodes: [
          { sym: 'O', x: -0.95, y: 0, charge: '2−', lonePairs: 4 },
          { sym: 'Mn', x: 0, y: 0, charge: '4+' },
          { sym: 'O', x: 0.95, y: 0, charge: '2−', lonePairs: 4 }
        ],
        bonds: [
          [0, 1, 2, 'ionic'],
          [1, 2, 2, 'ionic']
        ]
      },
      transforms: []
    },
    {
      id: 'tungsten-carbide',
      name: 'Tungsten Carbide',
      commonName: 'Hardmetal',
      formula: 'WC',
      composition: { W: 1, C: 1 },
      bondType: 'Covalent + Metallic Bond',
      deltaEN: 0.19,
      polarity: 'Metallic-Covalent Solid',
      state: 'Ultra-Hard Gray Solid',
      bondExplanation:
        'Carbon atoms sit inside a dense Tungsten metal lattice, forming rigid directional W–C bonds that combine metallic toughness with ceramic hardness.',
      funFact:
        'Twice as stiff as steel and nearly as scratch-proof as diamond (9 Mohs!), Tungsten Carbide forms the tiny spinning ball at the tip of ballpoint pens, mining drills, and scratch-proof rings!',
      structure: {
        nodes: [
          { sym: 'W', x: -0.62, y: 0 },
          { sym: 'C', x: 0.62, y: 0 }
        ],
        bonds: [[0, 1, 1, 'metallic']]
      },
      transforms: []
    }
  ];

  // Rarity tier metadata & assignments for all 100 compounds
  const RARITY_META = {
    Common: { label: 'Common', order: 1, color: '#4ade80', bg: 'rgba(74, 222, 128, 0.14)', border: 'rgba(74, 222, 128, 0.4)' },
    Uncommon: { label: 'Uncommon', order: 2, color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)', border: 'rgba(56, 189, 248, 0.4)' },
    Rare: { label: 'Rare', order: 3, color: '#c084fc', bg: 'rgba(192, 132, 252, 0.14)', border: 'rgba(192, 132, 252, 0.42)' },
    Exotic: { label: 'Exotic', order: 4, color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.16)', border: 'rgba(251, 191, 36, 0.45)' }
  };

  const RARITY_BY_ID = {
    // Common (everyday air, water, food, rocks, household essentials)
    'water': 'Common',
    'carbon-dioxide': 'Common',
    'oxygen-gas': 'Common',
    'hydrogen-gas': 'Common',
    'nitrogen-gas': 'Common',
    'methane': 'Common',
    'ammonia': 'Common',
    'sodium-chloride': 'Common',
    'silicon-dioxide': 'Common',
    'iron-oxide': 'Common',
    'calcium-carbonate': 'Common',
    'baking-soda': 'Common',
    'acetic-acid': 'Common',
    'ethanol': 'Common',
    'carbonic-acid': 'Common',
    'carbon-steel': 'Common',
    'sodium-hypochlorite': 'Common',
    'zinc-oxide': 'Common',
    'titanium-dioxide': 'Common',
    'magnesium-chloride': 'Common',
    'potassium-chloride': 'Common',
    'calcium-oxide': 'Common',
    'sodium-hydroxide': 'Common',
    'sulfuric-acid': 'Common',
    'hydrochloric-acid': 'Common',
    'chlorine-gas': 'Common',
    'aluminum-oxide': 'Common',
    'magnesium-oxide': 'Common',
    'acetone': 'Common',
    'sodium-sulfate': 'Common',
    'magnesium-sulfate': 'Common',
    'calcium-sulfate': 'Common',
    'silver-sulfide': 'Common',
    'manganese-dioxide': 'Common',

    // Uncommon (lab, industrial, geological, specialty household)
    'hydrogen-peroxide': 'Uncommon',
    'carbon-monoxide': 'Uncommon',
    'ozone': 'Uncommon',
    'sulfur-dioxide': 'Uncommon',
    'hydrogen-sulfide': 'Uncommon',
    'calcium-chloride': 'Uncommon',
    'sodium-fluoride': 'Uncommon',
    'potassium-iodide': 'Uncommon',
    'potassium-hydroxide': 'Uncommon',
    'sodium-carbonate': 'Uncommon',
    'calcium-hydroxide': 'Uncommon',
    'magnesium-hydroxide': 'Uncommon',
    'nitric-acid': 'Uncommon',
    'phosphoric-acid': 'Uncommon',
    'ethane': 'Uncommon',
    'ethylene': 'Uncommon',
    'acetylene': 'Uncommon',
    'methanol': 'Uncommon',
    'urea': 'Uncommon',
    'brass-alloy': 'Uncommon',
    'bronze-alloy': 'Uncommon',
    'copper-oxide': 'Uncommon',
    'iron-sulfide': 'Uncommon',
    'pyrite': 'Uncommon',
    'nitrous-oxide': 'Uncommon',
    'nitrogen-dioxide': 'Uncommon',
    'nitric-oxide': 'Uncommon',
    'propene': 'Uncommon',
    'glycine': 'Uncommon',
    'boric-acid': 'Uncommon',
    'sulfurous-acid': 'Uncommon',
    'copper-sulfate': 'Uncommon',
    'potassium-nitrate': 'Uncommon',
    'sodium-nitrate': 'Uncommon',

    // Rare (specialized halogens, volcanic, optical, organic lab reagents)
    'sulfur-trioxide': 'Rare',
    'hydrogen-fluoride': 'Rare',
    'fluorine-gas': 'Rare',
    'hydrogen-bromide': 'Rare',
    'hydrogen-iodide': 'Rare',
    'bromine-liquid': 'Rare',
    'iodine-solid': 'Rare',
    'formaldehyde': 'Rare',
    'formic-acid': 'Rare',
    'sodium-oxide': 'Rare',
    'potassium-oxide': 'Rare',
    'potassium-bromide': 'Rare',
    'sodium-bromide': 'Rare',
    'silver-chloride': 'Rare',
    'lithium-hydroxide': 'Rare',
    'chloroform': 'Rare',
    'carbon-tetrachloride': 'Rare',
    'phosphine': 'Rare',
    'silane': 'Rare',
    'hydrazine': 'Rare',
    'nitrous-acid': 'Rare',
    'potassium-permanganate': 'Rare',
    'silver-nitrate': 'Rare',
    'lead-sulfide': 'Rare',
    'mercury-sulfide': 'Rare',

    // Exotic (spacecraft, stardust, extreme chemistry)
    'lithium-fluoride': 'Exotic',
    'lithium-oxide': 'Exotic',
    'hydrogen-cyanide': 'Exotic',
    'boron-trifluoride': 'Exotic',
    'sulfur-hexafluoride': 'Exotic',
    'silicon-carbide': 'Exotic',
    'tungsten-carbide': 'Exotic'
  };

  // Build index and calculate molar mass automatically from elements.js
  const COMPOUND_BY_KEY = {};
  const RECIPE_ELEMENTS = new Set();

  COMPOUNDS.forEach((c) => {
    c.key = makeFormulaKey(c.composition);
    c.rarity = RARITY_BY_ID[c.id] || 'Uncommon';
    let mass = 0;
    let totalProtons = 0;
    let atomCount = 0;
    Object.entries(c.composition).forEach(([sym, count]) => {
      RECIPE_ELEMENTS.add(sym);
      const el = window.ChemLab.ELEMENT_BY_SYMBOL[sym];
      if (el) {
        mass += el.mass * count;
        totalProtons += el.number * count;
      }
      atomCount += count;
    });
    c.molarMass = Number(mass.toFixed(2));
    c.totalProtons = totalProtons;
    c.atomCount = atomCount;
    COMPOUND_BY_KEY[c.key] = c;
  });

  window.ChemLab.makeFormulaKey = makeFormulaKey;
  window.ChemLab.RARITY_META = RARITY_META;
  window.ChemLab.COMPOUNDS = COMPOUNDS;
  window.ChemLab.COMPOUND_BY_KEY = COMPOUND_BY_KEY;
  window.ChemLab.RECIPE_ELEMENTS = RECIPE_ELEMENTS;
})();
