(function () {
  window.ChemLab = window.ChemLab || {};

  // Starter reagents available immediately in the Reaction Bench (compounds + pure elements)
  // Prefix 'el:' denotes a pure element from ELEMENTS; otherwise it's a compound id from COMPOUNDS.
  const STARTER_REAGENTS = [
    'water',
    'acetic-acid',
    'baking-soda',
    'hydrochloric-acid',
    'sodium-hydroxide',
    'hydrogen-peroxide',
    'oxygen-gas',
    'hydrogen-gas',
    'methane',
    'carbon-dioxide',
    'calcium-carbonate',
    'calcium-hydroxide',
    'sodium-chloride',
    'potassium-iodide',
    'copper-sulfate',
    'silver-nitrate',
    'potassium-permanganate',
    'ammonia',
    'el:Na',
    'el:K',
    'el:Mg',
    'el:Fe',
    'el:Zn',
    'el:Cu',
    'el:C',
    'el:S'
  ];

  // Canonical key for order-independent reactant lookup
  function makeReactionKey(reactants) {
    return reactants.slice().sort().join('+');
  }

  // 25 iconic, scientifically accurate chemical reactions
  const REACTIONS = [
    // --- ACID–BASE & CARBONATE FIZZ ---
    {
      id: 'vinegar-baking-soda',
      name: 'Baking Soda Volcano',
      rarity: 'Common',
      reactionType: 'Acid–Base + Gas',
      reactants: ['baking-soda', 'acetic-acid'],
      trigger: 'room',
      equation: 'NaHCO₃ + CH₃COOH → CH₃COONa + H₂O + CO₂↑',
      unlockCompoundIds: ['water', 'carbon-dioxide'],
      explanation:
        'Acetic acid (vinegar) reacts immediately with sodium bicarbonate (baking soda), producing sodium acetate, water, and a vigorous burst of Carbon Dioxide (CO₂) gas bubbles!',
      clue: 'Combine a classic kitchen acid with a white baking powder carbonate at room temperature.',
      effect: {
        type: 'fizz',
        liquidBefore: '#38bdf8',
        liquidAfter: '#7dd3fc',
        particleColor: '#e0f2fe',
        secondaryColor: '#38bdf8',
        sound: 'fizz',
        badge: '💨 Vigorous CO₂ Fizz'
      }
    },
    {
      id: 'hcl-naoh-neutralization',
      name: 'Classic Acid–Base Neutralization',
      rarity: 'Common',
      reactionType: 'Acid–Base',
      reactants: ['hydrochloric-acid', 'sodium-hydroxide'],
      trigger: 'room',
      equation: 'HCl + NaOH → NaCl + H₂O',
      unlockCompoundIds: ['sodium-chloride', 'water'],
      explanation:
        'Strong hydrochloric acid (H⁺ Cl⁻) neutralizes strong sodium hydroxide (Na⁺ OH⁻) in an exothermic reaction, forming harmless Table Salt (NaCl) dissolved in pure Water (H₂O)!',
      clue: 'Mix a strong acid with a strong alkali hydroxide to produce everyday salt water.',
      effect: {
        type: 'glow-heat',
        liquidBefore: '#60a5fa',
        liquidAfter: '#34d399',
        particleColor: '#a7f3d0',
        secondaryColor: '#34d399',
        sound: 'chime',
        badge: '🌡️ Exothermic Neutralization'
      }
    },
    {
      id: 'chalk-hcl-fizz',
      name: 'Acid Dissolving Limestone',
      rarity: 'Common',
      reactionType: 'Acid–Carbonate',
      reactants: ['calcium-carbonate', 'hydrochloric-acid'],
      trigger: 'room',
      equation: 'CaCO₃ + 2 HCl → CaCl₂ + H₂O + CO₂↑',
      unlockCompoundIds: ['calcium-chloride', 'water', 'carbon-dioxide'],
      explanation:
        'Hydrochloric acid attacks solid Calcium Carbonate (chalk/marble), dissolving it into Calcium Chloride solution while releasing rapid streams of CO₂ gas — the geologist’s classic “acid test” for limestone!',
      clue: 'Drop a strong acid onto chalk/limestone at room temperature.',
      effect: {
        type: 'fizz',
        liquidBefore: '#94a3b8',
        liquidAfter: '#cbd5e1',
        particleColor: '#f8fafc',
        secondaryColor: '#38bdf8',
        sound: 'fizz',
        badge: '🫧 Rapid CO₂ Effervescence'
      }
    },
    {
      id: 'antacid-stomach-acid',
      name: 'Antacid Relief (Milk of Magnesia)',
      rarity: 'Uncommon',
      reactionType: 'Acid–Base',
      reactants: ['magnesium-hydroxide', 'hydrochloric-acid'],
      trigger: 'room',
      equation: 'Mg(OH)₂ + 2 HCl → MgCl₂ + 2 H₂O',
      unlockCompoundIds: ['magnesium-chloride', 'water'],
      explanation:
        'Cloudy white Milk of Magnesia gently neutralizes excess hydrochloric stomach acid, clearing into dissolved Magnesium Chloride and pure Water.',
      clue: 'Neutralize stomach acid using a gentle magnesium-based hydroxide.',
      effect: {
        type: 'color-shift',
        liquidBefore: '#e2e8f0',
        liquidAfter: '#38bdf8',
        particleColor: '#bae6fd',
        secondaryColor: '#38bdf8',
        sound: 'chime',
        badge: '✨ Milky → Clear Solution'
      }
    },
    {
      id: 'ammonia-hcl-smoke',
      name: 'White Smoke from Two Gases',
      rarity: 'Uncommon',
      reactionType: 'Acid–Base Synthesis',
      reactants: ['ammonia', 'hydrochloric-acid'],
      trigger: 'room',
      equation: 'NH₃(g) + HCl(g) → NH₄Cl(s)',
      unlockCompoundIds: [],
      explanation:
        'Invisible Ammonia gas and Hydrogen Chloride gas collide and instantly crystallize in mid-air into a dense white cloud of solid Ammonium Chloride (NH₄Cl) smoke!',
      clue: 'Combine a pungent nitrogen base gas with Hydrogen Chloride at room temperature.',
      effect: {
        type: 'smoke',
        liquidBefore: '#1e293b',
        liquidAfter: '#cbd5e1',
        particleColor: '#f8fafc',
        secondaryColor: '#94a3b8',
        sound: 'fizz',
        badge: '☁️ Dense White Smoke'
      }
    },
    {
      id: 'co2-water-soda',
      name: 'Carbonating Sparkling Water',
      rarity: 'Common',
      reactionType: 'Synthesis',
      reactants: ['carbon-dioxide', 'water'],
      trigger: 'room',
      equation: 'CO₂ + H₂O ⇌ H₂CO₃',
      unlockCompoundIds: ['carbonic-acid'],
      explanation:
        'Carbon Dioxide dissolves into Water to form weak Carbonic Acid (H₂CO₃), giving sparkling water and fizzy drinks their crisp, tangy bubbles!',
      clue: 'Dissolve a common exhaled gas into pure water.',
      effect: {
        type: 'fizz',
        liquidBefore: '#0ea5e9',
        liquidAfter: '#38bdf8',
        particleColor: '#e0f2fe',
        secondaryColor: '#7dd3fc',
        sound: 'fizz',
        badge: '🫧 Sparkling Carbonation'
      }
    },

    // --- PRECIPITATION & COLOR-CHANGE TESTS ---
    {
      id: 'limewater-co2-test',
      name: 'Milky Limewater CO₂ Test',
      rarity: 'Common',
      reactionType: 'Precipitation',
      reactants: ['calcium-hydroxide', 'carbon-dioxide'],
      trigger: 'room',
      equation: 'Ca(OH)₂ + CO₂ → CaCO₃↓ + H₂O',
      unlockCompoundIds: ['calcium-carbonate', 'water'],
      explanation:
        'Bubbling Carbon Dioxide through crystal-clear limewater instantly turns it cloudy milk-white as insoluble Chalk (CaCO₃) precipitates out!',
      clue: 'Bubble CO₂ through clear slaked lime (calcium hydroxide) solution.',
      effect: {
        type: 'precipitate',
        liquidBefore: '#38bdf8',
        liquidAfter: '#e2e8f0',
        particleColor: '#ffffff',
        secondaryColor: '#cbd5e1',
        sound: 'chime',
        badge: '🥛 Cloudy White CaCO₃ Precipitate'
      }
    },
    {
      id: 'silver-chloride-precipitate',
      name: 'Snowy Silver Chloride Precipitate',
      rarity: 'Uncommon',
      reactionType: 'Double Replacement',
      reactants: ['silver-nitrate', 'sodium-chloride'],
      trigger: 'room',
      equation: 'AgNO₃ + NaCl → AgCl↓ + NaNO₃',
      unlockCompoundIds: ['silver-chloride', 'sodium-nitrate'],
      explanation:
        'Silver ions (Ag⁺) and Chloride ions (Cl⁻) swap partners immediately to form snow-white solid Silver Chloride (AgCl) crystals drifting to the bottom of the flask!',
      clue: 'Mix clear Silver Nitrate solution with ordinary table salt.',
      effect: {
        type: 'precipitate',
        liquidBefore: '#38bdf8',
        liquidAfter: '#64748b',
        particleColor: '#f8fafc',
        secondaryColor: '#e2e8f0',
        sound: 'chime',
        badge: '❄️ Snow-White AgCl Crystals'
      }
    },
    {
      id: 'copper-sulfate-hydration',
      name: 'Electric Blue Hydration Test',
      rarity: 'Common',
      reactionType: 'Hydration / Color Shift',
      reactants: ['copper-sulfate', 'water'],
      trigger: 'room',
      equation: 'CuSO₄(white) + 5 H₂O → CuSO₄·5H₂O(blue)',
      unlockCompoundIds: ['copper-sulfate'],
      explanation:
        'Water molecules coordinate around Copper(II) ions, instantly transforming pale anhydrous Copper Sulfate into a dazzling electric sapphire-blue solution!',
      clue: 'Add pure water to Copper(II) Sulfate to reveal its famous color shift.',
      effect: {
        type: 'color-shift',
        liquidBefore: '#cbd5e1',
        liquidAfter: '#2563eb',
        particleColor: '#60a5fa',
        secondaryColor: '#3b82f6',
        sound: 'chime',
        badge: '💙 Vivid Sapphire Blue Shift'
      }
    },
    {
      id: 'copper-hydroxide-precipitate',
      name: 'Sky-Blue Copper Hydroxide Gel',
      rarity: 'Uncommon',
      reactionType: 'Precipitation',
      reactants: ['copper-sulfate', 'sodium-hydroxide'],
      trigger: 'room',
      equation: 'CuSO₄ + 2 NaOH → Cu(OH)₂↓ + Na₂SO₄',
      unlockCompoundIds: ['sodium-sulfate'],
      explanation:
        'Mixing blue Copper(II) Sulfate with Sodium Hydroxide instantly precipitates thick, luminous turquoise-blue Copper(II) Hydroxide clouds while forming Sodium Sulfate in solution!',
      clue: 'Combine blue Copper(II) Sulfate with a strong sodium alkali base.',
      effect: {
        type: 'precipitate',
        liquidBefore: '#3b82f6',
        liquidAfter: '#0284c7',
        particleColor: '#38bdf8',
        secondaryColor: '#22d3ee',
        sound: 'chime',
        badge: '💎 Turquoise Precipitate'
      }
    },

    // --- CATALYTIC FOAM & REDOX ---
    {
      id: 'elephant-toothpaste',
      name: 'Elephant Toothpaste!',
      rarity: 'Common',
      reactionType: 'Catalytic Decomposition',
      reactants: ['hydrogen-peroxide', 'potassium-iodide'],
      trigger: 'room',
      equation: '2 H₂O₂ —(KI)→ 2 H₂O + O₂↑',
      unlockCompoundIds: ['water', 'oxygen-gas'],
      explanation:
        'Potassium Iodide acts as a rapid catalyst, tearing apart Hydrogen Peroxide into warm Water and torrents of Oxygen gas — erupting in a towering column of steaming foam!',
      clue: 'Add an iodide salt catalyst to Hydrogen Peroxide at room temperature.',
      effect: {
        type: 'foam',
        liquidBefore: '#38bdf8',
        liquidAfter: '#fde68a',
        particleColor: '#fef3c7',
        secondaryColor: '#f59e0b',
        sound: 'foam',
        badge: '🫧 Giant Oxygen Foam Eruption!'
      }
    },
    {
      id: 'permanganate-peroxide-genie',
      name: 'Purple Magic Steam Plume',
      rarity: 'Rare',
      reactionType: 'Redox',
      reactants: ['potassium-permanganate', 'hydrogen-peroxide'],
      trigger: 'room',
      equation: '2 KMnO₄ + 3 H₂O₂ → 2 MnO₂↓ + 2 KOH + 2 H₂O + 3 O₂↑',
      unlockCompoundIds: ['manganese-dioxide', 'potassium-hydroxide', 'oxygen-gas'],
      explanation:
        'Deep royal-purple Potassium Permanganate oxidizes Hydrogen Peroxide dramatically — turning brown with Manganese Dioxide precipitate while billowing hot Oxygen steam!',
      clue: 'Mix deep-purple permanganate crystals with Hydrogen Peroxide.',
      effect: {
        type: 'color-shift',
        liquidBefore: '#9333ea',
        liquidAfter: '#78350f',
        particleColor: '#e879f9',
        secondaryColor: '#f59e0b',
        sound: 'foam',
        badge: '🔮 Purple → Brown + O₂ Steam'
      }
    },

    // --- METALS + WATER / ACIDS / SALTS ---
    {
      id: 'sodium-water-spark',
      name: 'Sodium Fizzing on Water',
      rarity: 'Common',
      reactionType: 'Single Replacement',
      reactants: ['el:Na', 'water'],
      trigger: 'room',
      equation: '2 Na + 2 H₂O → 2 NaOH + H₂↑',
      unlockCompoundIds: ['sodium-hydroxide', 'hydrogen-gas'],
      explanation:
        'Soft Sodium metal darts violently across the water’s surface, donating electrons to form alkaline Sodium Hydroxide, scorching heat, golden sparks, and flammable Hydrogen gas!',
      clue: 'Drop a soft Group 1 Alkali Metal (#11) straight into pure water.',
      effect: {
        type: 'spark-flash',
        liquidBefore: '#0ea5e9',
        liquidAfter: '#38bdf8',
        particleColor: '#fde047',
        secondaryColor: '#fb923c',
        sound: 'spark',
        badge: '⚡ Golden Sparks + H₂ Gas!'
      }
    },
    {
      id: 'potassium-water-lilac',
      name: 'Potassium Lilac Flame on Water',
      rarity: 'Rare',
      reactionType: 'Single Replacement',
      reactants: ['el:K', 'water'],
      trigger: 'room',
      equation: '2 K + 2 H₂O → 2 KOH + H₂↑',
      unlockCompoundIds: ['potassium-hydroxide', 'hydrogen-gas'],
      explanation:
        'Even more reactive than Sodium! Potassium ignites the escaping Hydrogen gas immediately with an unmistakable violet-lilac flame while producing Potassium Hydroxide!',
      clue: 'Drop the Group 1 metal directly below Sodium (#19) into water.',
      effect: {
        type: 'flame',
        liquidBefore: '#0ea5e9',
        liquidAfter: '#a855f7',
        particleColor: '#e879f9',
        secondaryColor: '#c084fc',
        sound: 'boom',
        badge: '🔥 Lilac Flame + H₂ Ignition!'
      }
    },
    {
      id: 'zinc-hcl-hydrogen',
      name: 'Lab Hydrogen Gas Generator',
      rarity: 'Common',
      reactionType: 'Single Replacement',
      reactants: ['el:Zn', 'hydrochloric-acid'],
      trigger: 'room',
      equation: 'Zn + 2 HCl → ZnCl₂ + H₂↑',
      unlockCompoundIds: ['hydrogen-gas'],
      explanation:
        'Zinc metal displaces Hydrogen from Hydrochloric Acid, steadily bubbling pure Hydrogen gas (H₂) to the surface — the classic school lab way to collect Hydrogen!',
      clue: 'Drop Zinc metal into Hydrochloric Acid at room temperature.',
      effect: {
        type: 'fizz',
        liquidBefore: '#38bdf8',
        liquidAfter: '#94a3b8',
        particleColor: '#e2e8f0',
        secondaryColor: '#38bdf8',
        sound: 'fizz',
        badge: '💨 Pure H₂ Gas Bubbles'
      }
    },
    {
      id: 'iron-copper-displacement',
      name: 'Copper-Plating an Iron Nail',
      rarity: 'Uncommon',
      reactionType: 'Single Replacement',
      reactants: ['el:Fe', 'copper-sulfate'],
      trigger: 'room',
      equation: 'Fe + CuSO₄ → FeSO₄ + Cu↓',
      unlockCompoundIds: [],
      explanation:
        'Because Iron is more reactive than Copper, Iron atoms trade places with Copper ions — slowly turning the sapphire-blue liquid pale green while coating the Iron in reddish-orange Copper metal!',
      clue: 'Dip Iron metal into vibrant blue Copper(II) Sulfate solution.',
      effect: {
        type: 'color-shift',
        liquidBefore: '#2563eb',
        liquidAfter: '#22c55e',
        particleColor: '#f97316',
        secondaryColor: '#4ade80',
        sound: 'chime',
        badge: '🟠 Blue → Green + Copper Coating'
      }
    },
    {
      id: 'copper-silver-tree',
      name: 'Glittering Silver Crystal Tree',
      rarity: 'Rare',
      reactionType: 'Single Replacement',
      reactants: ['el:Cu', 'silver-nitrate'],
      trigger: 'room',
      equation: 'Cu + 2 AgNO₃ → Cu(NO₃)₂ + 2 Ag↓',
      unlockCompoundIds: [],
      explanation:
        'Copper displaces Silver ions from clear Silver Nitrate — turning the liquid dreamy ocean blue as sparkling metallic Silver needles grow like frost crystals!',
      clue: 'Place Copper metal inside clear Silver Nitrate solution.',
      effect: {
        type: 'precipitate',
        liquidBefore: '#94a3b8',
        liquidAfter: '#0284c7',
        particleColor: '#f1f5f9',
        secondaryColor: '#38bdf8',
        sound: 'chime',
        badge: '✨ Sparkling Silver Needles'
      }
    },

    // --- COMBUSTION & SPARK-TRIGGERED REACTIONS ---
    {
      id: 'hydrogen-oxygen-rocket',
      name: 'Hydrogen Rocket Combustion',
      rarity: 'Common',
      reactionType: 'Combustion / Synthesis',
      reactants: ['hydrogen-gas', 'oxygen-gas'],
      trigger: 'spark',
      equation: '2 H₂ + O₂ —(⚡)→ 2 H₂O',
      unlockCompoundIds: ['water'],
      explanation:
        'A tiny spark ignites Hydrogen and Oxygen gases with a dramatic bright pop, releasing immense energy and condensing into completely clean pure Water (H₂O) — the exact chemistry powering space rockets!',
      clue: 'Mix two elemental gases that make water, then ignite them with a ⚡ Spark!',
      effect: {
        type: 'spark-flash',
        liquidBefore: '#0f172a',
        liquidAfter: '#38bdf8',
        particleColor: '#38bdf8',
        secondaryColor: '#fef08a',
        sound: 'boom',
        badge: '🚀 Bright Pop → Pure H₂O!'
      }
    },
    {
      id: 'methane-combustion',
      name: 'Bunsen Burner Blue Flame',
      rarity: 'Common',
      reactionType: 'Combustion',
      reactants: ['methane', 'oxygen-gas'],
      trigger: 'spark',
      equation: 'CH₄ + 2 O₂ —(⚡)→ CO₂ + 2 H₂O',
      unlockCompoundIds: ['carbon-dioxide', 'water'],
      explanation:
        'Igniting Methane (natural gas) in abundant Oxygen burns with a crisp, hot sapphire-blue flame, converting fuel cleanly into Carbon Dioxide and Water vapor!',
      clue: 'Combine natural gas (Methane) with Oxygen gas and press ⚡ Spark!',
      effect: {
        type: 'flame',
        liquidBefore: '#0f172a',
        liquidAfter: '#1d4ed8',
        particleColor: '#38bdf8',
        secondaryColor: '#60a5fa',
        sound: 'boom',
        badge: '🔥 Crisp Blue Bunsen Flame'
      }
    },
    {
      id: 'magnesium-oxygen-flare',
      name: 'Blinding White Magnesium Flare',
      rarity: 'Uncommon',
      reactionType: 'Combustion / Synthesis',
      reactants: ['el:Mg', 'oxygen-gas'],
      trigger: 'spark',
      equation: '2 Mg + O₂ —(⚡)→ 2 MgO',
      unlockCompoundIds: ['magnesium-oxide'],
      explanation:
        'Ignited Magnesium burns in Oxygen with a dazzling sun-bright white brilliance, leaving behind powdery white Magnesium Oxide (MgO) — used in emergency flares and fireworks!',
      clue: 'Ignite shiny Magnesium ribbon in Oxygen gas with ⚡ Spark!',
      effect: {
        type: 'spark-flash',
        liquidBefore: '#0f172a',
        liquidAfter: '#f8fafc',
        particleColor: '#ffffff',
        secondaryColor: '#fef08a',
        sound: 'spark',
        badge: '☀️ Dazzling White Flash → MgO'
      }
    },
    {
      id: 'carbon-oxygen-burn',
      name: 'Glowing Charcoal Combustion',
      rarity: 'Common',
      reactionType: 'Combustion / Synthesis',
      reactants: ['el:C', 'oxygen-gas'],
      trigger: 'heat',
      equation: 'C + O₂ —(🔥)→ CO₂',
      unlockCompoundIds: ['carbon-dioxide'],
      explanation:
        'Heated Carbon glows bright orange-red as it combines with Oxygen gas to form Carbon Dioxide (CO₂).',
      clue: 'Heat pure Carbon in Oxygen gas using 🔥 Heat.',
      effect: {
        type: 'flame',
        liquidBefore: '#1e293b',
        liquidAfter: '#ea580c',
        particleColor: '#fb923c',
        secondaryColor: '#facc15',
        sound: 'sizzle',
        badge: '🔥 Glowing Embers → CO₂'
      }
    },
    {
      id: 'iron-oxygen-rust',
      name: 'Steel Wool Sparking Into Rust',
      rarity: 'Uncommon',
      reactionType: 'Oxidation / Synthesis',
      reactants: ['el:Fe', 'oxygen-gas'],
      trigger: 'heat',
      equation: '4 Fe + 3 O₂ —(🔥)→ 2 Fe₂O₃',
      unlockCompoundIds: ['iron-oxide'],
      explanation:
        'Heated Iron rapidly oxidizes in Oxygen with showers of orange sparks, transforming shiny metal into reddish-brown Iron(III) Oxide (rust)!',
      clue: 'Apply 🔥 Heat to Iron and Oxygen gas to speed up rusting into a spark shower!',
      effect: {
        type: 'spark-flash',
        liquidBefore: '#1e293b',
        liquidAfter: '#b91c1c',
        particleColor: '#fb923c',
        secondaryColor: '#ef4444',
        sound: 'spark',
        badge: '✨ Orange Sparks → Rust (Fe₂O₃)'
      }
    },
    {
      id: 'iron-sulfur-synthesis',
      name: 'Glowing Iron Sulfide Fusion',
      rarity: 'Rare',
      reactionType: 'Synthesis',
      reactants: ['el:Fe', 'el:S'],
      trigger: 'heat',
      equation: 'Fe + S —(🔥)→ FeS',
      unlockCompoundIds: ['iron-sulfide'],
      explanation:
        'Heating magnetic Iron powder with yellow Sulfur powder triggers a self-sustaining red glow that fuses them chemically into non-magnetic Iron(II) Sulfide (FeS)!',
      clue: 'Mix Iron and yellow Sulfur together, then apply 🔥 Heat.',
      effect: {
        type: 'glow-heat',
        liquidBefore: '#facc15',
        liquidAfter: '#334155',
        particleColor: '#fb923c',
        secondaryColor: '#ef4444',
        sound: 'sizzle',
        badge: '🌋 Exothermic Red Glow → FeS'
      }
    },
    {
      id: 'sulfur-oxygen-volcanic',
      name: 'Ghostly Blue Sulfur Flame',
      rarity: 'Rare',
      reactionType: 'Combustion',
      reactants: ['el:S', 'oxygen-gas'],
      trigger: 'spark',
      equation: 'S + O₂ —(⚡)→ SO₂',
      unlockCompoundIds: ['sulfur-dioxide'],
      explanation:
        'Ignited Sulfur melts into blood-red liquid and burns in Oxygen with an eerie electric-blue volcanic flame, producing pungent Sulfur Dioxide (SO₂)!',
      clue: 'Ignite yellow Sulfur in Oxygen gas with ⚡ Spark.',
      effect: {
        type: 'flame',
        liquidBefore: '#eab308',
        liquidAfter: '#1d4ed8',
        particleColor: '#60a5fa',
        secondaryColor: '#818cf8',
        sound: 'sizzle',
        badge: '💙 Electric Blue Volcanic Flame'
      }
    },

    // --- THERMAL DECOMPOSITION (SINGLE REACTANT + HEAT!) ---
    {
      id: 'limestone-kiln-decomp',
      name: 'Lime Kiln Thermal Decomposition',
      rarity: 'Exotic',
      reactionType: 'Thermal Decomposition',
      reactants: ['calcium-carbonate'],
      trigger: 'heat',
      equation: 'CaCO₃ —(🔥)→ CaO + CO₂↑',
      unlockCompoundIds: ['calcium-oxide', 'carbon-dioxide'],
      explanation:
        'Intense kiln heat splits solid Limestone (Calcium Carbonate) all by itself — driving off Carbon Dioxide gas and leaving incandescent Quicklime (CaO) used in cement for millennia!',
      clue: 'Place JUST Limestone/Chalk in the vessel by itself and apply intense 🔥 Heat!',
      effect: {
        type: 'glow-heat',
        liquidBefore: '#cbd5e1',
        liquidAfter: '#fef08a',
        particleColor: '#ffffff',
        secondaryColor: '#fbbf24',
        sound: 'sizzle',
        badge: '🔥 Limelight Glow → CaO + CO₂'
      }
    }
  ];

  // Index by canonical reactant key
  const REACTION_BY_KEY = {};
  REACTIONS.forEach((rx) => {
    rx.key = makeReactionKey(rx.reactants);
    REACTION_BY_KEY[rx.key] = rx;
  });

  window.ChemLab.STARTER_REAGENTS = STARTER_REAGENTS;
  window.ChemLab.REACTIONS = REACTIONS;
  window.ChemLab.REACTION_BY_KEY = REACTION_BY_KEY;
  window.ChemLab.makeReactionKey = makeReactionKey;
})();
