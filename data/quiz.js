(function () {
  window.ChemLab = window.ChemLab || {};

  const SEEN_STORAGE_KEY = 'elemixlab_seen_qs_v1';
  const AI_KEY_STORAGE = 'elemixlab_gemini_key_v1';
  const AI_ENABLED_STORAGE = 'elemixlab_ai_enabled_v1';
  const MAX_SEEN_HISTORY = 300;

  // 7 selectable quiz categories
  const QUIZ_CATEGORIES = [
    {
      id: 'symbols',
      label: 'Periodic Table Symbols',
      icon: '🔤',
      description: 'Element letters, Latin symbols, families, states, and periodic table hunts.'
    },
    {
      id: 'build',
      label: 'Create Compounds',
      icon: '🧪',
      description: 'Hands-on challenges building molecules from all 100 compounds on the periodic table.'
    },
    {
      id: 'reactions',
      label: 'What Does It Create?',
      icon: '⚗️',
      description: 'Identify what compound given elements form — plus live chemical reaction outcomes.'
    },
    {
      id: 'mass-neutrons',
      label: 'Atomic Mass & Neutrons',
      icon: '⚖️',
      description: 'Mass numbers, atomic weights, neutron math, isotopes, and compound molar mass.'
    },
    {
      id: 'protons',
      label: 'Protons & Atomic Number',
      icon: '⚛️',
      description: 'Atomic numbers, proton counts, nuclear identity, and interactive table picks.'
    },
    {
      id: 'electrons',
      label: 'Electrons & Shells',
      icon: '⚡',
      description: 'Neutral electrons, shell arrays, valence counts, ions, and the octet rule.'
    },
    {
      id: 'bonds',
      label: 'Chemical Bonds',
      icon: '🔗',
      description: 'Covalent, ionic, metallic, bond orders, electronegativity pull, and polarity.'
    }
  ];

  const QUIZ_DIFFICULTIES = [
    {
      id: 'easy',
      label: 'Easy',
      badge: 'Foundations',
      icon: '🌱',
      color: '#4ade80',
      description: 'Everyday elements (H, O, C, N, Na, Cl), simple 2–3 atom molecules, and core basics.'
    },
    {
      id: 'medium',
      label: 'Medium',
      badge: 'Standard Lab',
      icon: '🔬',
      color: '#38bdf8',
      description: 'Mid-table elements, neutron & valence shell math, 3–5 atom compounds, and bonding.'
    },
    {
      id: 'hard',
      label: 'Hard',
      badge: 'Master Chemist',
      icon: '🔥',
      color: '#fb7185',
      description: 'Heavy/Latin elements, multi-atom compounds, ions, isotopes, molar mass, and hidden-number hunts.'
    },
    {
      id: 'mixed',
      label: 'Mixed',
      badge: 'All Levels',
      icon: '🎲',
      color: '#a78bfa',
      description: 'A balanced endless mix ramping from Easy → Medium → Hard across your chosen topics.'
    }
  ];

  // Persistent anti-repeat memory
  function loadSeenHistory() {
    try {
      const raw = localStorage.getItem(SEEN_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && Array.isArray(parsed.ids) && Array.isArray(parsed.prompts)) {
        return parsed;
      }
    } catch (_) {}
    return { ids: [], prompts: [] };
  }

  function saveSeenHistory(hist) {
    try {
      localStorage.setItem(
        SEEN_STORAGE_KEY,
        JSON.stringify({
          ids: hist.ids.slice(-MAX_SEEN_HISTORY),
          prompts: hist.prompts.slice(-MAX_SEEN_HISTORY)
        })
      );
    } catch (_) {}
  }

  function recordSeenQuestions(questions) {
    const hist = loadSeenHistory();
    const idSet = new Set(hist.ids);
    const promptSet = new Set(hist.prompts);
    (questions || []).forEach((q) => {
      if (q.id && !idSet.has(q.id)) {
        hist.ids.push(q.id);
        idSet.add(q.id);
      }
      if (q.prompt && !promptSet.has(q.prompt)) {
        hist.prompts.push(q.prompt);
        promptSet.add(q.prompt);
      }
    });
    saveSeenHistory(hist);
  }

  function clearSeenHistory() {
    saveSeenHistory({ ids: [], prompts: [] });
  }

  function getAiApiKey() {
    try {
      return (localStorage.getItem(AI_KEY_STORAGE) || '').trim();
    } catch (_) {
      return '';
    }
  }

  function setAiApiKey(key) {
    try {
      const clean = (key || '').trim();
      if (clean) localStorage.setItem(AI_KEY_STORAGE, clean);
      else localStorage.removeItem(AI_KEY_STORAGE);
    } catch (_) {}
  }

  function isAiEnabled() {
    try {
      const val = localStorage.getItem(AI_ENABLED_STORAGE);
      return val === null ? true : val === 'true';
    } catch (_) {
      return true;
    }
  }

  function setAiEnabled(val) {
    try {
      localStorage.setItem(AI_ENABLED_STORAGE, String(Boolean(val)));
    } catch (_) {}
  }

  // Handcrafted anchor questions across all 7 categories × 3 difficulties
  const HANDCRAFTED_QUESTIONS = [
    {
      id: 'sym-oxygen',
      categoryId: 'symbols',
      difficulty: 'easy',
      topic: 'Periodic Table Symbols',
      type: 'mcq',
      prompt: 'What is the periodic table symbol (letter) for Oxygen?',
      options: ['O', 'Ox', 'Og', 'Os'],
      answerIndex: 0,
      hint: 'Oxygen is element #8 in Group 16. Its symbol is a single capital letter.',
      explanation: 'Oxygen’s chemical symbol is O (atomic number 8). Og is Oganesson and Os is Osmium.'
    },
    {
      id: 'sym-sodium',
      categoryId: 'symbols',
      difficulty: 'medium',
      topic: 'Periodic Table Symbols',
      type: 'mcq',
      prompt: 'What is the chemical symbol for Sodium (from Latin natrium)?',
      options: ['So', 'Sd', 'Na', 'S'],
      answerIndex: 2,
      hint: 'Sodium’s symbol comes from Latin “natrium”. S is Sulfur!',
      explanation: 'Sodium’s symbol is Na (atomic number 11), derived from Latin natrium.'
    },
    {
      id: 'sym-tungsten',
      categoryId: 'symbols',
      difficulty: 'hard',
      topic: 'Periodic Table Symbols',
      type: 'mcq',
      prompt: 'Which element carries the periodic table symbol W (from wolfram)?',
      options: ['Tungsten', 'Tin', 'Titanium', 'Thallium'],
      answerIndex: 0,
      hint: 'Famous for ultra-high-melting lightbulb filaments and tungsten carbide!',
      explanation: 'Tungsten’s symbol is W (atomic number 74), from the mineral wolfram.'
    },
    {
      id: 'sym-mercury',
      categoryId: 'symbols',
      difficulty: 'hard',
      topic: 'Periodic Table Symbols',
      type: 'mcq',
      prompt: 'What is the chemical symbol for Mercury, the only liquid metal at room temperature?',
      options: ['Me', 'Mc', 'Mg', 'Hg'],
      answerIndex: 3,
      hint: 'Comes from Greek “hydrargyrum” (liquid silver). Mg is Magnesium!',
      explanation: 'Mercury’s symbol is Hg (atomic number 80), from hydrargyrum.'
    },
    {
      id: 'sym-lead',
      categoryId: 'symbols',
      difficulty: 'hard',
      topic: 'Periodic Table Symbols',
      type: 'mcq',
      prompt: 'Lead’s symbol comes from Latin “plumbum” (origin of the word plumber). What is it?',
      options: ['Ld', 'Le', 'Pb', 'Pd'],
      answerIndex: 2,
      hint: 'Look at the first and fifth letters of “plumbum”! Pd is Palladium.',
      explanation: 'Lead’s symbol is Pb (atomic number 82), from Latin plumbum.'
    },
    {
      id: 'neutrons-charge',
      categoryId: 'mass-neutrons',
      difficulty: 'easy',
      topic: 'Atomic Mass & Neutrons',
      type: 'mcq',
      prompt: 'What is the electrical charge of a neutron, and where is it located?',
      options: [
        'Positive (+1), orbiting outside the nucleus',
        'Negative (−1), inside the nucleus',
        'Neutral (0), inside the nucleus',
        'Neutral (0), orbiting outside the nucleus'
      ],
      answerIndex: 2,
      hint: '“Neutron” sounds like “neutral”! Protons and neutrons sit together in the center.',
      explanation: 'Neutrons carry zero electrical charge and sit inside the central nucleus alongside protons.'
    },
    {
      id: 'mass-particles',
      categoryId: 'mass-neutrons',
      difficulty: 'easy',
      topic: 'Atomic Mass & Neutrons',
      type: 'mcq',
      prompt: 'Which two subatomic particles make up almost ALL of an atom’s atomic mass?',
      options: ['Protons and Electrons', 'Protons and Neutrons', 'Neutrons and Electrons', 'Only Electrons'],
      answerIndex: 1,
      hint: 'Electrons are roughly 1,836 times lighter than nuclear particles!',
      explanation: 'Protons and neutrons each weigh ~1 u and account for over 99.9% of an atom’s mass.'
    },
    {
      id: 'mass-isotope-def',
      categoryId: 'mass-neutrons',
      difficulty: 'medium',
      topic: 'Atomic Mass & Neutrons',
      type: 'mcq',
      prompt: 'Carbon-12 and Carbon-14 are isotopes of Carbon (atomic #6). What differs between them?',
      options: [
        'Carbon-14 has 2 more protons',
        'Carbon-14 has 2 more neutrons',
        'Carbon-14 has 2 fewer electrons',
        'They are completely different elements'
      ],
      answerIndex: 1,
      hint: 'Isotopes of the same element always have the same proton count (6)!',
      explanation: 'Carbon-12 has 6 neutrons while Carbon-14 has 8 neutrons. Isotopes differ only in neutron count.'
    },
    {
      id: 'mass-chlorine-decimal',
      categoryId: 'mass-neutrons',
      difficulty: 'hard',
      topic: 'Atomic Mass & Neutrons',
      type: 'mcq',
      prompt: 'Why is Chlorine’s atomic mass listed as 35.45 instead of a whole number?',
      options: [
        'Chlorine atoms have fractional protons',
        'It is a weighted average of natural Chlorine isotopes (Cl-35 and Cl-37)',
        'Electrons randomly change its weight',
        'Chlorine loses half a neutron when bonding'
      ],
      answerIndex: 1,
      hint: 'About 75% of natural Chlorine is Cl-35 and ~25% is Cl-37.',
      explanation: 'Standard atomic mass is the weighted average of all naturally occurring isotopes (~35.45 u).'
    },
    {
      id: 'protons-define',
      categoryId: 'protons',
      difficulty: 'easy',
      topic: 'Protons & Atomic Number',
      type: 'mcq',
      prompt: 'Which subatomic particle determines an element’s identity (its atomic number)?',
      options: ['Neutrons', 'Valence electrons', 'Protons', 'Photons'],
      answerIndex: 2,
      hint: 'Changing electrons makes an ion; changing neutrons makes an isotope.',
      explanation: 'Protons define an atom’s atomic number and chemical element identity.'
    },
    {
      id: 'electrons-noble',
      categoryId: 'electrons',
      difficulty: 'easy',
      topic: 'Electrons & Shells',
      type: 'mcq',
      prompt: 'Why are Noble Gases like Neon (Ne) and Argon (Ar) chemically unreactive?',
      options: [
        'They have no electrons at all',
        'Their outermost valence electron shell is already completely full',
        'Their nuclei contain no neutrons',
        'They are heavy metals'
      ],
      answerIndex: 1,
      hint: 'Atoms bond to complete their outer electron shell (octet rule).',
      explanation: 'Neon ([2, 8]) and Argon ([2, 8, 8]) already have full outer octets.'
    },
    {
      id: 'electrons-first-shell',
      categoryId: 'electrons',
      difficulty: 'hard',
      topic: 'Electrons & Shells',
      type: 'mcq',
      prompt: 'Why does Hydrogen only need 2 shared electrons to become stable instead of 8?',
      options: [
        'Hydrogen is a noble gas',
        'Period 1 only has a single 1s shell, which holds a maximum of 2 electrons (duet rule)',
        'Hydrogen has 6 hidden inner electrons',
        'Hydrogen never forms covalent bonds'
      ],
      answerIndex: 1,
      hint: 'Look at how many elements exist in Period 1 of the periodic table!',
      explanation: 'The first shell (1s) holds at most 2 electrons, so Hydrogen follows the duet rule.'
    },
    {
      id: 'bond-covalent-def',
      categoryId: 'bonds',
      difficulty: 'easy',
      topic: 'Chemical Bonds',
      type: 'mcq',
      prompt: 'How do two nonmetal atoms form a covalent bond (such as in H₂O or O₂)?',
      options: [
        'By fusing their nuclei together',
        'By sharing one or more pairs of valence electrons',
        'By trading protons between nuclei',
        'By losing all neutrons'
      ],
      answerIndex: 1,
      hint: '“Co-” means shared together, and “-valent” refers to valence electrons!',
      explanation: 'Covalent bonds form when nonmetals share pairs of valence electrons to fill their outer shells.'
    },
    {
      id: 'struct-water-bent',
      categoryId: 'bonds',
      difficulty: 'medium',
      topic: 'Chemical Bonds',
      type: 'mcq',
      prompt: 'Why is a Water molecule (H₂O) bent instead of straight like Carbon Dioxide (CO₂)?',
      options: [
        'Hydrogen atoms attract each other magnetically',
        'Oxygen has 2 unshared lone pairs of electrons that push the O–H bonds together',
        'Water is held together by ionic bonds',
        'Oxygen only has 2 valence electrons'
      ],
      answerIndex: 1,
      hint: 'Oxygen (6 valence e⁻) uses 2 electrons to bond with Hydrogen, leaving 2 lone pairs!',
      explanation: 'Oxygen’s two lone pairs repel the bonding O–H pairs, bending H₂O.'
    },
    {
      id: 'bond-metallic',
      categoryId: 'bonds',
      difficulty: 'medium',
      topic: 'Chemical Bonds',
      type: 'mcq',
      prompt: 'How are atoms held together in a metallic alloy like Brass (CuZn) or Bronze (CuSn)?',
      options: [
        'A shared “sea” of freely moving delocalized valence electrons surrounding metal cations',
        'Rigid triple covalent bonds between metal nuclei',
        'Hydrogen bonds between protons',
        'Metals cannot bond with each other'
      ],
      answerIndex: 0,
      hint: 'This free-flowing electron cloud is also why metals conduct electricity!',
      explanation: 'Metallic bonding features positive metal ions immersed in a delocalized sea of mobile electrons.'
    },
    {
      id: 'struct-co2-nonpolar',
      categoryId: 'bonds',
      difficulty: 'hard',
      topic: 'Chemical Bonds',
      type: 'mcq',
      prompt: 'Each C=O bond in Carbon Dioxide (CO₂) is polar, yet the overall CO₂ molecule is nonpolar. Why?',
      options: [
        'Oxygen has zero electronegativity',
        'The two C=O bonds pull equally in exact opposite directions and cancel out',
        'Carbon steals all electrons from Oxygen',
        'CO₂ is an ionic solid'
      ],
      answerIndex: 1,
      hint: 'Picture a symmetrical tug-of-war pulling equally left and right!',
      explanation: 'Because CO₂ is symmetrical, the two equal bond dipoles point in opposite directions and cancel out.'
    },
    {
      id: 'bond-most-en',
      categoryId: 'bonds',
      difficulty: 'hard',
      topic: 'Chemical Bonds',
      type: 'mcq',
      prompt: 'Which element on the entire periodic table has the highest electronegativity (strongest electron pull)?',
      options: ['Oxygen (O)', 'Chlorine (Cl)', 'Fluorine (F)', 'Francium (Fr)'],
      answerIndex: 2,
      hint: 'Electronegativity peaks at Group 17, Period 2!',
      explanation: 'Fluorine (F, EN = 3.98) has the strongest pull on bonding electrons of any element.'
    }
  ];

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function distinctNumbers(correct, candidates, minVal) {
    const set = new Set([correct]);
    const minV = minVal != null ? minVal : 0;
    for (const c of candidates) {
      if (set.size >= 4) break;
      const v = Math.round(c);
      if (v >= minV && v !== correct) set.add(v);
    }
    let step = 1;
    while (set.size < 4) {
      if (correct + step >= minV) set.add(correct + step);
      if (set.size < 4 && correct - step >= minV) set.add(correct - step);
      step++;
    }
    return shuffle(Array.from(set));
  }

  // Massive multi-template procedural synthesizer (1,400+ unique questions across 118 elements, 100 compounds, 25 reactions!)
  function buildProceduralPool(categoryId, difficulty) {
    const els = window.ChemLab.ELEMENTS || [];
    const comps = window.ChemLab.COMPOUNDS || [];
    const rxs = window.ChemLab.REACTIONS || [];
    const catMeta = window.ChemLab.CATEGORY_META || {};
    const out = [];

    const elTier = (el) => {
      if (el.number <= 20) return 'easy';
      if (el.number <= 54) return 'medium';
      return 'hard';
    };

    const compTier = (c) => {
      if (c.atomCount <= 3 && c.rarity === 'Common') return 'easy';
      if (c.atomCount <= 5 && c.rarity !== 'Exotic') return 'medium';
      return 'hard';
    };

    const tierEls = els.filter((e) => elTier(e) === difficulty);
    const tierComps = comps.filter((c) => compTier(c) === difficulty);

    if (categoryId === 'symbols') {
      // Template A: Name -> Symbol
      tierEls.forEach((el) => {
        const wrongs = shuffle(els.filter((x) => x.symbol !== el.symbol && Math.abs(x.number - el.number) <= 22))
          .slice(0, 3)
          .map((x) => x.symbol);
        const options = shuffle([el.symbol, ...wrongs]);
        out.push({
          id: `proc-sym-n2s-${el.symbol}`,
          categoryId: 'symbols',
          difficulty,
          topic: 'Periodic Table Symbols',
          type: 'mcq',
          prompt: `What is the periodic table symbol for ${el.name}?`,
          options,
          answerIndex: options.indexOf(el.symbol),
          hint: `${el.name} is element #${el.number} in Period ${el.period}.`,
          explanation: `${el.name} has the chemical symbol ${el.symbol} (atomic number ${el.number}).`
        });

        // Template B: Symbol -> Name
        const wrongNames = shuffle(els.filter((x) => x.symbol !== el.symbol && Math.abs(x.number - el.number) <= 25))
          .slice(0, 3)
          .map((x) => x.name);
        const nameOpts = shuffle([el.name, ...wrongNames]);
        out.push({
          id: `proc-sym-s2n-${el.symbol}`,
          categoryId: 'symbols',
          difficulty,
          topic: 'Periodic Table Symbols',
          type: 'mcq',
          prompt: `Which chemical element is represented by the symbol ${el.symbol}?`,
          options: nameOpts,
          answerIndex: nameOpts.indexOf(el.name),
          hint: `It sits at atomic number #${el.number} (${(catMeta[el.category] || {}).label || el.category}).`,
          explanation: `${el.symbol} is the symbol for ${el.name} (atomic number ${el.number}).`
        });

        // Template C: Element Family Classification
        const correctCat = (catMeta[el.category] || {}).label;
        if (correctCat) {
          const allCats = Object.values(catMeta).map((m) => m.label).filter((l) => l !== correctCat);
          const famOpts = shuffle([correctCat, ...shuffle(allCats).slice(0, 3)]);
          out.push({
            id: `proc-sym-fam-${el.symbol}`,
            categoryId: 'symbols',
            difficulty,
            topic: 'Periodic Table Symbols',
            type: 'mcq',
            prompt: `Which periodic table family does ${el.name} (${el.symbol}) belong to?`,
            options: famOpts,
            answerIndex: famOpts.indexOf(correctCat),
            hint: `${el.name} is in Period ${el.period}${el.group ? `, Group ${el.group}` : ' (f-block)'}.`,
            explanation: `${el.name} (${el.symbol}) is classified as a ${correctCat}.`
          });
        }

        // Template D: Interactive Periodic Table Hunt (find element by name/period)
        if (el.number <= 86) {
          out.push({
            id: `proc-sym-pick-${el.symbol}`,
            categoryId: 'symbols',
            difficulty,
            topic: 'Periodic Table Symbols',
            type: 'table-pick',
            prompt:
              difficulty === 'hard'
                ? `Find and click ${el.name} on the periodic table (names & numbers hidden!).`
                : `Find and click ${el.name} (${(catMeta[el.category] || {}).label || ''}, Period ${el.period}) on the periodic table.`,
            targetSymbol: el.symbol,
            hideNames: true,
            hideNumbers: difficulty === 'hard',
            hint: `${el.name} has symbol ${el.symbol} and atomic number #${el.number} in Period ${el.period}.`,
            explanation: `${el.name} is ${el.symbol} (#${el.number}, Period ${el.period}).`
          });
        }
      });
    } else if (categoryId === 'build') {
      const buildable = tierComps.filter((c) => c.atomCount <= 8);
      const fallbackBuildable = buildable.length >= 10 ? buildable : comps.filter((c) => c.atomCount <= 8);
      fallbackBuildable.forEach((c) => {
        const recipeText = Object.entries(c.composition)
          .map(([sym, n]) => `${n} ${window.ChemLab.ELEMENT_BY_SYMBOL[sym].name} (${sym})`)
          .join(' + ');
        out.push({
          id: `proc-build-${c.id}`,
          categoryId: 'build',
          difficulty,
          compoundKey: c.key,
          topic: 'Create Compounds',
          type: 'builder',
          prompt: `Create ${c.name} (${c.formula}) using the interactive periodic table below.`,
          instruction: `Place the right atoms in the synthesis chamber to assemble ${c.formula}.`,
          targetComposition: c.composition,
          targetFormula: c.formula,
          targetName: c.name,
          hint: `${c.name} (${c.formula}) combines ${recipeText}.`,
          explanation: `${c.name} (${c.formula}) is made from ${recipeText} (${c.bondType}).`
        });
      });
    } else if (categoryId === 'reactions') {
      // Template A: Given Elements Visual Strip -> Compound (across all 100 compounds!)
      const pool = tierComps.filter((c) => Object.keys(c.composition).length >= 2);
      const usePool = pool.length >= 10 ? pool : comps.filter((c) => Object.keys(c.composition).length >= 2);
      usePool.forEach((c) => {
        const correctName = c.commonName && c.commonName !== c.name ? `${c.name} (${c.commonName})` : c.name;
        const wrongSet = new Set();
        for (const x of shuffle(comps.filter((item) => item.id !== c.id))) {
          if (wrongSet.size >= 3) break;
          const label = x.commonName && x.commonName !== x.name && Math.random() > 0.5 ? `${x.name} (${x.commonName})` : x.name;
          if (label !== correctName) wrongSet.add(label);
        }
        const options = shuffle([correctName, ...Array.from(wrongSet)]);
        const givenElements = Object.entries(c.composition).map(([symbol, count]) => ({ symbol, count }));
        const givenText = givenElements
          .map((g) => {
            const elObj = window.ChemLab.ELEMENT_BY_SYMBOL[g.symbol];
            return `${g.count}× ${elObj ? elObj.name : g.symbol} (${g.symbol})`;
          })
          .join(' + ');
        out.push({
          id: `proc-react-comp-${c.id}`,
          categoryId: 'reactions',
          difficulty,
          compoundKey: c.key,
          topic: 'What Does It Create?',
          type: 'mcq',
          prompt: `When you bond ${givenText} together, what compound do they create?`,
          givenElements,
          options,
          answerIndex: options.indexOf(correctName),
          hint: `Look at the symbols combined (${c.formula}) — a ${c.bondType.toLowerCase()} compound.`,
          explanation: `These elements combine to create ${c.name} (${c.formula}), ${c.commonName}.`
        });
      });

      // Template B: Chemical Reactions from our 25-Reaction Bench!
      rxs.forEach((rx) => {
        const rxDiff = rx.rarity === 'Common' ? 'easy' : rx.rarity === 'Uncommon' ? 'medium' : 'hard';
        if (rxDiff !== difficulty) return;
        const rLabels = rx.reactants.map((rid) => {
          if (rid.startsWith('el:')) {
            const e = window.ChemLab.ELEMENT_BY_SYMBOL[rid.slice(3)];
            return e ? `${e.name} (${e.symbol})` : rid;
          }
          const cc = comps.find((x) => x.id === rid);
          return cc ? `${cc.name} (${cc.formula})` : rid;
        });
        const wrongBadges = shuffle(rxs.filter((x) => x.id !== rx.id && x.effect.badge !== rx.effect.badge))
          .slice(0, 3)
          .map((x) => x.effect.badge);
        if (wrongBadges.length < 3) return;
        const options = shuffle([rx.effect.badge, ...wrongBadges]);
        const trigText = rx.trigger === 'heat' ? ' with 🔥 Heat' : rx.trigger === 'spark' ? ' with ⚡ Spark' : '';
        out.push({
          id: `proc-react-bench-${rx.id}`,
          categoryId: 'reactions',
          difficulty,
          topic: 'What Does It Create?',
          type: 'mcq',
          prompt: `In the Reaction Bench, what happens when you react ${rLabels.join(' + ')}${trigText}?`,
          options,
          answerIndex: options.indexOf(rx.effect.badge),
          hint: `This is a ${rx.reactionType} reaction (${rx.name}).`,
          explanation: `${rx.equation} — ${rx.explanation}`
        });
      });
    } else if (categoryId === 'mass-neutrons') {
      tierEls
        .filter((e) => e.number >= 2)
        .forEach((el) => {
          // Template A: Calculate Neutrons
          const n = el.neutrons;
          const nums = distinctNumbers(n, [el.number, el.massNumber, n + 1, n - 1, n + 2, n - 2], 0);
          out.push({
            id: `proc-mass-neut-${el.symbol}`,
            categoryId: 'mass-neutrons',
            difficulty,
            topic: 'Atomic Mass & Neutrons',
            type: 'mcq',
            prompt: `${el.name}-${el.massNumber} has an atomic number of ${el.number} and mass number ${el.massNumber}. How many neutrons does it have?`,
            options: nums.map((x) => `${x} neutrons`),
            answerIndex: nums.indexOf(n),
            hint: `Neutrons = Mass Number − Atomic Number (${el.massNumber} − ${el.number}).`,
            explanation: `${el.name}-${el.massNumber} has ${el.number} protons and ${el.massNumber} − ${el.number} = ${n} neutrons.`
          });

          // Template B: Calculate Mass Number from Protons + Neutrons
          const mNums = distinctNumbers(el.massNumber, [el.number, el.neutrons, el.massNumber + 2, el.massNumber - 2], 2);
          out.push({
            id: `proc-mass-sum-${el.symbol}`,
            categoryId: 'mass-neutrons',
            difficulty,
            topic: 'Atomic Mass & Neutrons',
            type: 'mcq',
            prompt: `An atom of ${el.name} (${el.symbol}) contains ${el.number} protons and ${el.neutrons} neutrons. What is its mass number?`,
            options: mNums.map((x) => `Mass number ${x}`),
            answerIndex: mNums.indexOf(el.massNumber),
            hint: `Mass Number = Protons + Neutrons (${el.number} + ${el.neutrons}).`,
            explanation: `${el.number} protons + ${el.neutrons} neutrons gives a mass number of ${el.massNumber}.`
          });
        });

      // Template C: Compound Molar Mass (medium & hard)
      tierComps.forEach((c) => {
        const rounded = Math.round(c.molarMass);
        const mNums = distinctNumbers(rounded, [rounded + 12, rounded - 10, rounded + 18, Math.round(rounded * 1.5), Math.max(2, Math.round(rounded * 0.6))], 2);
        out.push({
          id: `proc-mass-molar-${c.id}`,
          categoryId: 'mass-neutrons',
          difficulty,
          compoundKey: c.key,
          topic: 'Atomic Mass & Neutrons',
          type: 'mcq',
          prompt: `What is the approximate molar mass of ${c.name} (${c.formula})?`,
          options: mNums.map((x) => `~${x} g/mol`),
          answerIndex: mNums.indexOf(rounded),
          hint: `Add up the atomic masses of every atom in ${c.formula}!`,
          explanation: `Summing the atomic weights of ${c.formula} yields ${c.molarMass} g/mol (~${rounded} g/mol).`
        });
      });
    } else if (categoryId === 'protons') {
      tierEls.forEach((el, idx) => {
        // Template A: Interactive Periodic Table click
        if (el.number <= 88) {
          out.push({
            id: `proc-prot-pick-${el.symbol}`,
            categoryId: 'protons',
            difficulty,
            topic: 'Protons & Atomic Number',
            type: 'table-pick',
            prompt:
              difficulty === 'hard'
                ? `Click ${el.name} (${el.number} protons) on the periodic table — atomic numbers are hidden!`
                : `Click the element on the interactive periodic table that has exactly ${el.number} protons.`,
            targetSymbol: el.symbol,
            hideNames: true,
            hideNumbers: difficulty === 'hard',
            hint: `${el.name} (${el.symbol}) is in Period ${el.period}${el.group ? `, Group ${el.group}` : ''} with atomic number #${el.number}.`,
            explanation: `${el.name} (${el.symbol}) has atomic number ${el.number}, meaning ${el.number} protons.`
          });
        }

        // Template B: Protons -> Element Name
        const wrongs = shuffle(els.filter((x) => x.symbol !== el.symbol && Math.abs(x.number - el.number) <= 12))
          .slice(0, 3)
          .map((x) => `${x.name} (${x.symbol})`);
        const correct = `${el.name} (${el.symbol})`;
        const options = shuffle([correct, ...wrongs]);
        out.push({
          id: `proc-prot-id-${el.symbol}`,
          categoryId: 'protons',
          difficulty,
          topic: 'Protons & Atomic Number',
          type: 'mcq',
          prompt: `An atom has exactly ${el.number} protons in its nucleus. Which element is it?`,
          options,
          answerIndex: options.indexOf(correct),
          hint: `Protons = Atomic Number (#${el.number}).`,
          explanation: `Atomic number ${el.number} belongs to ${el.name} (${el.symbol}).`
        });

        // Template C: Nuclear Transmutation (+1 proton)
        const nextEl = window.ChemLab.ELEMENT_BY_NUMBER[el.number + 1];
        if (nextEl && idx % 2 === 0) {
          const prevEl = window.ChemLab.ELEMENT_BY_NUMBER[el.number - 1];
          const twrongs = shuffle(
            els.filter((x) => x.number !== nextEl.number && Math.abs(x.number - el.number) <= 6)
          )
            .slice(0, 3)
            .map((x) => `${x.name} (#${x.number})`);
          const tcorr = `${nextEl.name} (#${nextEl.number})`;
          const topts = shuffle([tcorr, ...twrongs]);
          out.push({
            id: `proc-prot-trans-${el.symbol}`,
            categoryId: 'protons',
            difficulty,
            topic: 'Protons & Atomic Number',
            type: 'mcq',
            prompt: `If a nuclear fusion reaction adds 1 proton to ${el.name} (${el.number} protons), what new element is formed?`,
            options: topts,
            answerIndex: topts.indexOf(tcorr),
            hint: `${el.number} + 1 = ${nextEl.number} protons!${prevEl ? '' : ''}`,
            explanation: `Adding 1 proton raises the atomic number from ${el.number} to ${nextEl.number}, creating ${nextEl.name} (${nextEl.symbol}).`
          });
        }
      });
    } else if (categoryId === 'electrons') {
      tierEls.forEach((el) => {
        // Template A: Neutral Total Electrons
        const eNums = distinctNumbers(el.number, [el.valence, el.massNumber, el.number + 2, el.number - 2, el.number + 1], 1);
        out.push({
          id: `proc-elec-tot-${el.symbol}`,
          categoryId: 'electrons',
          difficulty,
          topic: 'Electrons & Shells',
          type: 'mcq',
          prompt: `How many total electrons orbit a neutral ${el.name} atom (atomic #${el.number})?`,
          options: eNums.map((x) => `${x} ${x === 1 ? 'electron' : 'electrons'}`),
          answerIndex: eNums.indexOf(el.number),
          hint: 'In a neutral atom, electrons equal protons (the atomic number)!',
          explanation: `Neutral ${el.name} has ${el.number} protons balanced by ${el.number} ${el.number === 1 ? 'electron' : 'electrons'}.`
        });

        // Template B: Valence Electrons from Shell Config
        const vNums = distinctNumbers(el.valence, [1, 2, 3, 4, 5, 6, 7, 8], 1);
        out.push({
          id: `proc-elec-val-${el.symbol}`,
          categoryId: 'electrons',
          difficulty,
          topic: 'Electrons & Shells',
          type: 'mcq',
          prompt: `${el.name} (${el.symbol}) has electron shells [${el.shells.join(', ')}]. How many valence electrons are in its outermost shell?`,
          options: vNums.map((x) => `${x} valence ${x === 1 ? 'electron' : 'electrons'}`),
          answerIndex: vNums.indexOf(el.valence),
          hint: 'Valence electrons sit in the LAST (outermost) shell!',
          explanation: `${el.name}’s outermost shell holds ${el.valence} valence ${el.valence === 1 ? 'electron' : 'electrons'}.`
        });

        // Template C: Shell Array -> Element Identification
        if (el.number <= 36) {
          const sWrongs = shuffle(els.filter((x) => x.symbol !== el.symbol && Math.abs(x.number - el.number) <= 8))
            .slice(0, 3)
            .map((x) => `${x.name} (${x.symbol})`);
          const sCorr = `${el.name} (${el.symbol})`;
          const sOpts = shuffle([sCorr, ...sWrongs]);
          out.push({
            id: `proc-elec-shells-${el.symbol}`,
            categoryId: 'electrons',
            difficulty,
            topic: 'Electrons & Shells',
            type: 'mcq',
            prompt: `Which neutral element has the electron shell configuration [${el.shells.join(', ')}]?`,
            options: sOpts,
            answerIndex: sOpts.indexOf(sCorr),
            hint: `Add the numbers in [${el.shells.join(' + ')}] to get the atomic number!`,
            explanation: `Adding ${el.shells.join(' + ')} = ${el.number} electrons, which is neutral ${el.name} (${el.symbol}).`
          });
        }
      });

      // Template D: Common Ions Electron Counts (medium & hard)
      const IONS = [
        { sym: 'Li⁺', el: 'Li', delta: -1, diff: 'medium' },
        { sym: 'Na⁺', el: 'Na', delta: -1, diff: 'medium' },
        { sym: 'K⁺', el: 'K', delta: -1, diff: 'medium' },
        { sym: 'Mg²⁺', el: 'Mg', delta: -2, diff: 'medium' },
        { sym: 'Ca²⁺', el: 'Ca', delta: -2, diff: 'hard' },
        { sym: 'Al³⁺', el: 'Al', delta: -3, diff: 'hard' },
        { sym: 'F⁻', el: 'F', delta: +1, diff: 'medium' },
        { sym: 'Cl⁻', el: 'Cl', delta: +1, diff: 'medium' },
        { sym: 'O²⁻', el: 'O', delta: +2, diff: 'hard' },
        { sym: 'S²⁻', el: 'S', delta: +2, diff: 'hard' },
        { sym: 'N³⁻', el: 'N', delta: +3, diff: 'hard' },
        { sym: 'Fe³⁺', el: 'Fe', delta: -3, diff: 'hard' }
      ];
      IONS.filter((ion) => ion.diff === difficulty).forEach((ion) => {
        const el = window.ChemLab.ELEMENT_BY_SYMBOL[ion.el];
        if (!el) return;
        const count = el.number + ion.delta;
        const nums = distinctNumbers(count, [el.number, el.number - ion.delta, count + 1, count - 1], 1);
        out.push({
          id: `proc-elec-ion-${ion.sym}`,
          categoryId: 'electrons',
          difficulty,
          topic: 'Electrons & Shells',
          type: 'mcq',
          prompt: `How many total electrons does a ${ion.sym} ion (${el.name}, atomic #${el.number}) have?`,
          options: nums.map((x) => `${x} electrons`),
          answerIndex: nums.indexOf(count),
          hint:
            ion.delta < 0
              ? `A positive ion LOST ${Math.abs(ion.delta)} electron(s): ${el.number} − ${Math.abs(ion.delta)}.`
              : `A negative ion GAINED ${ion.delta} electron(s): ${el.number} + ${ion.delta}.`,
          explanation: `${el.name} starts with ${el.number} electrons; ${ion.sym} has ${count} electrons.`
        });
      });
    } else if (categoryId === 'bonds') {
      // Template A: Primary Bond Type across all 100 compounds
      tierComps.forEach((c) => {
        const correct = /Ionic \+/i.test(c.bondType)
          ? 'Both Ionic and Covalent bonds'
          : /Ionic/i.test(c.bondType)
          ? 'Ionic bond'
          : /Metallic/i.test(c.bondType)
          ? 'Metallic bond'
          : /Nonpolar/i.test(c.bondType)
          ? 'Nonpolar Covalent bond'
          : 'Polar Covalent bond';
        const allTypes = [
          'Polar Covalent bond',
          'Nonpolar Covalent bond',
          'Ionic bond',
          'Metallic bond',
          'Both Ionic and Covalent bonds'
        ];
        const options = shuffle([correct, ...shuffle(allTypes.filter((t) => t !== correct)).slice(0, 3)]);
        out.push({
          id: `proc-bond-type-${c.id}`,
          categoryId: 'bonds',
          difficulty,
          compoundKey: c.key,
          topic: 'Chemical Bonds',
          type: 'mcq',
          prompt: `Which primary bond type holds ${c.name} (${c.formula}) together?`,
          options,
          answerIndex: options.indexOf(correct),
          hint: 'Nonmetal + nonmetal = Covalent; Metal + nonmetal = Ionic; Metal + metal = Metallic!',
          explanation: `${c.name} (${c.formula}) uses ${c.bondType} bonding. ${(c.bondExplanation || '').split(/(?<=[.!?])\s+/)[0]}`
        });

        // Template B: Highest Covalent Bond Order (Single / Double / Triple)
        const covOrders = (c.structure && c.structure.bonds || [])
          .filter((b) => b[3] === 'covalent')
          .map((b) => b[2]);
        if (covOrders.length > 0 && !/Ionic|Metallic/i.test(c.bondType)) {
          const maxOrd = Math.max(...covOrders);
          const ordLabel = maxOrd === 3 ? 'Triple covalent bond (≡)' : maxOrd === 2 ? 'Double covalent bond (=)' : 'Single covalent bond (—)';
          const ordOpts = shuffle([
            'Single covalent bond (—)',
            'Double covalent bond (=)',
            'Triple covalent bond (≡)',
            'Metallic electron-sea bond'
          ]);
          out.push({
            id: `proc-bond-ord-${c.id}`,
            categoryId: 'bonds',
            difficulty,
            compoundKey: c.key,
            topic: 'Chemical Bonds',
            type: 'mcq',
            prompt: `What is the highest covalent bond order found inside ${c.name} (${c.formula})?`,
            options: ordOpts,
            answerIndex: ordOpts.indexOf(ordLabel),
            hint: `Count how many electron pairs are shared between the atoms of ${c.formula}.`,
            explanation: `${c.name} (${c.formula}) contains a ${ordLabel.toLowerCase()}.`
          });
        }
      });

      // Template C: Electronegativity Pull Comparison between two reactive elements
      const enEls = tierEls.filter((e) => e.en !== null);
      for (let i = 0; i < Math.min(18, enEls.length); i++) {
        const a = enEls[i];
        const partner = enEls.find((b) => b.symbol !== a.symbol && Math.abs(b.en - a.en) >= 0.45);
        if (!partner) continue;
        const winner = a.en > partner.en ? a : partner;
        const loser = winner === a ? partner : a;
        const opts = shuffle([
          `${winner.name} (${winner.symbol})`,
          `${loser.name} (${loser.symbol})`,
          'They pull with identical strength',
          'Neither element has electrons'
        ]);
        out.push({
          id: `proc-bond-en-${a.symbol}-${partner.symbol}`,
          categoryId: 'bonds',
          difficulty,
          topic: 'Chemical Bonds',
          type: 'mcq',
          prompt: `In a chemical bond between ${a.name} (${a.symbol}) and ${partner.name} (${partner.symbol}), which atom pulls bonding electrons more strongly?`,
          options: opts,
          answerIndex: opts.indexOf(`${winner.name} (${winner.symbol})`),
          hint: 'Electronegativity generally increases moving RIGHT across a period and UP a group toward Fluorine!',
          explanation: `${winner.name} (EN ${winner.en}) is more electronegative than ${loser.name} (EN ${loser.en}), so it pulls electrons closer.`
        });
      }
    }

    return out;
  }

  function countTotalProceduralPool() {
    let total = HANDCRAFTED_QUESTIONS.length;
    QUIZ_CATEGORIES.forEach((c) => {
      ['easy', 'medium', 'hard'].forEach((d) => {
        total += buildProceduralPool(c.id, d).length;
      });
    });
    return total;
  }

  function questionSignature(q) {
    if (!q) return '';
    const ge = Array.isArray(q.givenElements)
      ? '::' + q.givenElements.map((g) => `${g.symbol}${g.count}`).sort().join('+')
      : '';
    return `${q.prompt || ''}${ge}`;
  }

  // Synchronous endless procedural generator with persistent anti-repeat filtering
  function generateQuiz(config, preseededAiQuestions) {
    const opts = config || {};
    const selectedCategories =
      Array.isArray(opts.categories) && opts.categories.length > 0
        ? opts.categories.slice()
        : QUIZ_CATEGORIES.map((c) => c.id);
    const difficulty = opts.difficulty || 'mixed';
    const targetCount = opts.count || 10;
    const allowedDiffs = difficulty === 'mixed' ? ['easy', 'medium', 'hard'] : [difficulty];

    const hist = loadSeenHistory();
    const seenIds = new Set(hist.ids);
    const seenPrompts = new Set(hist.prompts);

    const chosen = [];
    const usedIds = new Set();
    const usedSigs = new Set();
    const usedCompoundKeys = new Set();

    // Include any valid AI-generated questions first!
    (preseededAiQuestions || []).forEach((q) => {
      if (chosen.length >= targetCount) return;
      const sig = questionSignature(q);
      if (usedSigs.has(sig)) return;
      chosen.push(q);
      usedIds.add(q.id);
      usedSigs.add(sig);
      if (q.compoundKey) usedCompoundKeys.add(q.compoundKey);
    });

    // Build per-category queues prioritizing NEVER-BEFORE-SEEN questions first!
    const queues = {};
    selectedCategories.forEach((catId) => {
      let all = HANDCRAFTED_QUESTIONS.filter(
        (q) => q.categoryId === catId && allowedDiffs.includes(q.difficulty)
      );
      allowedDiffs.forEach((d) => {
        all = all.concat(buildProceduralPool(catId, d));
      });

      const unseen = [];
      const older = [];
      const localSigSet = new Set();
      shuffle(all).forEach((q) => {
        const sig = questionSignature(q);
        if (localSigSet.has(sig) || usedSigs.has(sig)) return;
        localSigSet.add(sig);
        if (!seenIds.has(q.id) && !seenPrompts.has(q.prompt) && !seenPrompts.has(sig)) unseen.push(q);
        else older.push(q);
      });
      queues[catId] = unseen.concat(older);
    });

    const catOrder = shuffle(selectedCategories);
    let safety = 0;
    let cursor = 0;
    while (chosen.length < targetCount && safety < 300) {
      safety++;
      const catId = catOrder[cursor % catOrder.length];
      cursor++;
      const qList = queues[catId];
      if (!qList || qList.length === 0) continue;

      let pickIdx = qList.findIndex(
        (q) =>
          !usedIds.has(q.id) &&
          !usedSigs.has(questionSignature(q)) &&
          (!q.compoundKey || !usedCompoundKeys.has(q.compoundKey))
      );
      if (pickIdx === -1) {
        pickIdx = qList.findIndex((q) => !usedIds.has(q.id) && !usedSigs.has(questionSignature(q)));
      }
      if (pickIdx === -1) continue;

      const pick = qList.splice(pickIdx, 1)[0];
      usedIds.add(pick.id);
      usedSigs.add(questionSignature(pick));
      if (pick.compoundKey) usedCompoundKeys.add(pick.compoundKey);
      chosen.push(pick);
    }

    if (difficulty === 'mixed') {
      const rank = { easy: 0, medium: 1, hard: 2 };
      chosen.sort((a, b) => (rank[a.difficulty] || 0) - (rank[b.difficulty] || 0));
    }

    if (!opts.skipRecordSeen) {
      recordSeenQuestions(chosen);
    }

    return chosen;
  }

  // Validate AI-returned questions against real 118 elements before using
  function validateAiQuestions(list) {
    const valid = [];
    (list || []).forEach((q) => {
      if (!q || !q.prompt || !q.type) return;
      if (q.type === 'table-pick') {
        if (!window.ChemLab.ELEMENT_BY_SYMBOL[q.targetSymbol]) return;
      } else if (q.type === 'builder') {
        if (!q.targetComposition) return;
        const ok = Object.entries(q.targetComposition).every(
          ([sym, cnt]) => Boolean(window.ChemLab.ELEMENT_BY_SYMBOL[sym]) && cnt > 0
        );
        if (!ok) return;
      } else if (q.type === 'mcq') {
        if (!Array.isArray(q.options) || q.options.length !== 4) return;
        if (q.givenElements) {
          const ok = q.givenElements.every(
            (g) => Boolean(window.ChemLab.ELEMENT_BY_SYMBOL[g.symbol]) && g.count > 0
          );
          if (!ok) delete q.givenElements;
        }
      }
      valid.push(q);
    });
    return valid;
  }

  // Async Endless AI + Anti-Repeat Question Generator
  async function generateEndlessQuiz(config) {
    const opts = config || {};
    const count = opts.count || 10;
    const hist = loadSeenHistory();
    let aiQuestions = [];
    let source = 'endless';
    let aiError = null;

    if (isAiEnabled() && typeof fetch === 'function') {
      try {
        const res = await fetch('/api/quiz/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            categories: opts.categories || QUIZ_CATEGORIES.map((c) => c.id),
            difficulty: opts.difficulty || 'mixed',
            count,
            recentPrompts: hist.prompts.slice(-60),
            apiKey: getAiApiKey()
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.source === 'ai' && Array.isArray(data.questions) && data.questions.length > 0) {
            aiQuestions = validateAiQuestions(data.questions);
            source = aiQuestions.length >= count ? 'ai' : 'hybrid';
          } else if (data.error) {
            aiError = data.error;
          }
        }
      } catch (_) {
        // Offline or file:// open — seamlessly use 1,400+ procedural endless engine!
      }
    }

    const questions = generateQuiz(opts, aiQuestions);
    return {
      questions,
      source,
      aiCount: Math.min(aiQuestions.length, questions.length),
      aiError
    };
  }

  window.ChemLab.QUIZ_CATEGORIES = QUIZ_CATEGORIES;
  window.ChemLab.QUIZ_DIFFICULTIES = QUIZ_DIFFICULTIES;
  window.ChemLab.QUESTION_BANK = HANDCRAFTED_QUESTIONS;
  window.ChemLab.generateQuiz = generateQuiz;
  window.ChemLab.generateEndlessQuiz = generateEndlessQuiz;
  window.ChemLab.countTotalProceduralPool = countTotalProceduralPool;
  window.ChemLab.loadSeenHistory = loadSeenHistory;
  window.ChemLab.clearSeenHistory = clearSeenHistory;
  window.ChemLab.getAiApiKey = getAiApiKey;
  window.ChemLab.setAiApiKey = setAiApiKey;
  window.ChemLab.isAiEnabled = isAiEnabled;
  window.ChemLab.setAiEnabled = setAiEnabled;
})();
