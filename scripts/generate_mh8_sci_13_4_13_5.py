# scripts/generate_mh8_sci_13_4_13_5.py
import json
import datetime

# Helper to build a canonical question object
def make_q(topic_code, subtopic_name, seq, q_text, options, correct_letter, step1, step2, step3, vault, diff, bloom):
    q_code = f"{topic_code}-OSC-{seq:03d}"
    
    opts = []
    for letter, text in options:
        opts.append({
            "id": letter,
            "text": text,
            "isCorrect": (letter == correct_letter)
        })
        
    solution = f"**Step 1:** {step1}\n**Step 2:** {step2}\n**Step 3:** {step3} Therefore, the correct option is **({correct_letter}) {dict(options)[correct_letter]}**."
    
    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z")
    
    return {
        "id": q_code,
        "questionCode": q_code,
        "topicCode": topic_code,
        "class": "8",
        "className": "Class 8",
        "board": "Maharashtra Board",
        "boardCode": "MH",
        "subject": "General Science",
        "subjectCode": "SCI",
        "chapter": "Chemical Change and Chemical Bond",
        "chapterNumber": 13,
        "topicNumber": topic_code.split('-')[-1],
        "subtopic": subtopic_name,
        "type": "OSC",
        "marks": 4,
        "estimatedTime": 60 if vault == "exam" else 90,
        "difficulty": diff,
        "bloomsTaxonomy": bloom,
        "text": q_text,
        "options": opts,
        "correctAnswer": correct_letter,
        "solution": solution,
        "vault": vault,
        "createdAt": now_iso,
        "updatedAt": now_iso
    }

questions = []

# ==============================================================================
# TOPIC 13.4.1: Transfer of electrons from metal to non-metal to achieve stable octet
# Subtopic: Transfer of electrons from metal to non-metal to achieve stable octet
# Sequences: 858 to 888 (31 Exam Vault) + 889 to 898 (10 Foundation Vault)
# ==============================================================================
t13_4_1_sub = "Transfer of electrons from metal to non-metal to achieve stable octet"
t13_4_1_code = "MH-8-SCI-13-13.4.1"

# Exam Vault (31 Qs: 858 - 888)
raw_13_4_1_exam = [
    (
        "Which of the following elements has a stable duplet electronic configuration in its neutral state?",
        [("A", "Helium (\\(Z=2\\))"), ("B", "Hydrogen (\\(Z=1\\))"), ("C", "Lithium (\\(Z=3\\))"), ("D", "Beryllium (\\(Z=4\\))")],
        "A",
        "Recall the electronic configurations of noble gases.",
        "Helium has an atomic number of 2 with two electrons in its only K-shell, satisfying the duplet rule and making it inert.",
        "Helium naturally possesses a complete duplet configuration."
    ),
    (
        "Why do metal atoms tend to lose electrons during chemical combination?",
        [("A", "They have 1 to 3 valence electrons and low ionization energy"), ("B", "They have 5 to 7 valence electrons"), ("C", "They have high electron affinity"), ("D", "They have completely filled outermost shells")],
        "A",
        "Analyze the periodic properties and electronic structure of metals.",
        "Metals have 1, 2, or 3 electrons in their outermost shell; losing these electrons is energetically favorable to expose the stable underlying octet.",
        "Metals readily lose valence electrons due to their electropositive nature."
    ),
    (
        "When an atom of Sodium (\\(Na\\), \\(Z=11\\)) loses its outermost electron, what is the electronic configuration of the resulting cation \\(Na^+\\)?",
        [("A", "2, 8"), ("B", "2, 8, 1"), ("C", "2, 8, 2"), ("D", "2, 7")],
        "A",
        "Determine the electronic configuration of neutral sodium and trace electron loss.",
        "Neutral \\(Na\\) has configuration (2, 8, 1). Upon losing 1 valence electron from the M-shell, it forms \\(Na^+\\) with electronic configuration (2, 8).",
        "The electronic configuration of \\(Na^+\\) matches that of Neon (2, 8)."
    ),
    (
        "What type of ion is formed when a non-metal atom gains electrons to achieve an octet?",
        [("A", "Anion (negatively charged ion)"), ("B", "Cation (positively charged ion)"), ("C", "Neutral radical"), ("D", "Positron")],
        "A",
        "Understand the fundamental definition of ionization.",
        "Gaining negatively charged electrons results in an excess of electrons over protons in the nucleus, forming an anion.",
        "A non-metal gaining electrons forms a negatively charged anion."
    ),
    (
        "What is the electrostatic force of attraction between oppositely charged ions called?",
        [("A", "Ionic bond (electrovalent bond)"), ("B", "Covalent bond"), ("C", "Coordinate bond"), ("D", "Metallic bond")],
        "A",
        "Define chemical bonding types.",
        "The strong electrostatic force that binds oppositely charged cations and anions together is termed an ionic or electrovalent bond.",
        "The attractive force between oppositely charged ions constitutes an ionic bond."
    ),
    (
        "Which of the following electronic configurations represents a non-metallic atom that requires 2 electrons to complete its octet?",
        [("A", "2, 6"), ("B", "2, 8, 2"), ("C", "2, 8, 1"), ("D", "2, 8, 7")],
        "A",
        "Examine the valence shell of given configurations.",
        "Configuration (2, 6) corresponds to Oxygen (\\(Z=8\\)), which requires \\(8 - 6 = 2\\) electrons to attain a stable octet (2, 8).",
        "An atom with configuration 2, 6 needs 2 electrons for octet completion."
    ),
    (
        "During the formation of an ionic bond, which particle is transferred between interacting atoms?",
        [("A", "Valence electrons"), ("B", "Protons"), ("C", "Neutrons"), ("D", "Positrons")],
        "A",
        "Recall the subatomic basis of chemical bonding.",
        "Chemical bonding involves only the valence shell electrons; the nucleus containing protons and neutrons remains completely intact.",
        "Valence electrons are transferred from the metal to the non-metal."
    ),
    (
        "What is the charge on an Aluminium ion when it achieves a stable octet configuration (atomic number of \\(Al = 13\\))?",
        [("A", "\\(+3\\)"), ("B", "\\(+2\\)"), ("C", "\\(-3\\)"), ("D", "\\(+1\\)")],
        "A",
        "Write down the electronic configuration of Aluminium.",
        "Aluminium has configuration (2, 8, 3). It loses 3 valence electrons to achieve the stable octet of Neon (2, 8), leaving 13 protons and 10 electrons, giving net charge \\(+3\\).",
        "The Aluminium cation is represented as \\(Al^{3+}\\)."
    ),
    (
        "An atom of element \\(X\\) has electronic configuration (2, 8, 7). Which noble gas electronic configuration does it attain upon accepting one electron?",
        [("A", "Argon (2, 8, 8)"), ("B", "Neon (2, 8)"), ("C", "Krypton (2, 8, 18, 8)"), ("D", "Helium (2)")],
        "A",
        "Calculate the total electrons after gain.",
        "The neutral atom has \\(2+8+7=17\\) electrons (Chlorine). Gaining 1 electron results in 18 electrons with configuration (2, 8, 8), which is identical to Argon.",
        "Chlorine attains the stable configuration of Argon."
    ),
    (
        "Why do solid ionic compounds NOT conduct electricity?",
        [("A", "Their ions are locked firmly in a rigid crystal lattice and cannot move"), ("B", "They do not contain any ions"), ("C", "They have free electrons that cancel current"), ("D", "Their valence electrons are shared equally")],
        "A",
        "Relate physical state to electrical conductivity.",
        "Electrical conductivity requires mobile charge carriers. In the solid crystal lattice, strong electrostatic forces hold the ions rigidly in fixed positions.",
        "In solid state, absence of mobile ions prevents electrical conduction."
    ),
    (
        "Under which of the following conditions do ionic compounds conduct electric current?",
        [("A", "Both in molten state and in aqueous solution"), ("B", "Only in solid crystalline state"), ("C", "Only in gaseous state at low pressure"), ("D", "Neither in molten nor aqueous solution")],
        "A",
        "Examine the state transition of ionic compounds.",
        "When melted (fused) or dissolved in water, the crystal lattice breaks apart, releasing free, mobile cations and anions that migrate toward electrodes.",
        "Ionic compounds conduct electricity when molten or dissolved in water."
    ),
    (
        "What happens to the radius of a metal atom when it transforms into a cation by losing valence electrons?",
        [("A", "Its ionic radius is significantly smaller than the atomic radius"), ("B", "Its ionic radius is larger than the atomic radius"), ("C", "Its radius remains unchanged"), ("D", "Its radius becomes infinite")],
        "A",
        "Compare atomic and ionic radii.",
        "Loss of the outermost valence shell and the increased effective nuclear charge pulling the remaining electrons inward causes the cation to be smaller than the parent neutral atom.",
        "A cation is always smaller than its parent neutral atom."
    ),
    (
        "What happens to the radius of a non-metal atom when it forms an anion by gaining electrons?",
        [("A", "Its ionic radius is larger than the atomic radius"), ("B", "Its ionic radius is smaller than the atomic radius"), ("C", "Its radius decreases by half"), ("D", "Its radius remains strictly identical")],
        "A",
        "Compare atomic and ionic radii for anions.",
        "Adding electrons increases inter-electronic repulsion in the valence shell while nuclear charge remains constant, causing the electron cloud to expand.",
        "An anion is always larger than its parent neutral atom."
    ),
    (
        "Which of the following pairs of elements will most readily form an ionic compound?",
        [("A", "Potassium (\\(K\\)) and Fluorine (\\(F\\))"), ("B", "Carbon (\\(C\\)) and Oxygen (\\(O\\))"), ("C", "Nitrogen (\\(N\\)) and Hydrogen (\\(H\\))"), ("D", "Chlorine (\\(Cl\\)) and Oxygen (\\(O\\))")],
        "A",
        "Identify electropositive metal and electronegative non-metal pairs.",
        "Potassium is an alkali metal with 1 valence electron and very low ionization energy; Fluorine is a halogen with 7 valence electrons and high electron affinity. Their electronegativity difference is very large.",
        "The combination of Potassium and Fluorine forms an ionic bond."
    ),
    (
        "What is the net electrical charge of any stable ionic crystal compound?",
        [("A", "Zero (electrically neutral)"), ("B", "\\(+1\\)"), ("C", "\\(-1\\)"), ("D", "Dependent on temperature")],
        "A",
        "Apply the principle of electroneutrality.",
        "In any stable chemical compound, the total positive charge of all cations exactly balances the total negative charge of all anions, yielding net zero charge.",
        "All ionic compounds are electrically neutral overall."
    ),
    (
        "Why do ionic compounds exhibit high melting and boiling points?",
        [("A", "Enormous thermal energy is required to overcome the strong electrostatic forces between ions"), ("B", "They are formed by weak van der Waals interactions"), ("C", "They contain volatile organic radicals"), ("D", "They are made of lightweight gaseous molecules")],
        "A",
        "Analyze inter-particle forces in ionic crystals.",
        "The 3-dimensional lattice of alternating positive and negative ions is bound by strong Coulombic forces requiring large amounts of heat to break.",
        "Strong electrostatic attractions account for the high melting points of ionic compounds."
    ),
    (
        "Which property explains why striking an ionic crystal with a hammer causes it to shatter (brittleness)?",
        [("A", "Shifting ion layers brings ions of like charges into alignment, producing strong repulsion"), ("B", "The ions melt instantly under pressure"), ("C", "Valence electrons suddenly escape into the air"), ("D", "The chemical formula of the compound changes to a gas")],
        "A",
        "Explain the mechanical property of brittleness in ionic crystals.",
        "Applying a mechanical shear force shifts one plane of ions relative to the other. Like charges (\\(+\\) next to \\(+\\) and \\(-\\) next to \\(-\\)) come adjacent, causing violent electrostatic repulsion and fracturing the crystal.",
        "Repulsion between like charges upon layer displacement causes brittleness."
    ),
    (
        "Why do ionic solids readily dissolve in water (a polar solvent)?",
        [("A", "Water molecules have high dielectric constant and pull ions apart via hydration"), ("B", "Water chemically reduces the metal cations to elemental metals"), ("C", "Water molecules share electrons with the ions"), ("D", "Water acts as a non-polar hydrocarbon liquid")],
        "A",
        "Analyze the dissolution mechanism of ionic salts in water.",
        "Water is a polar molecule with partial negative Oxygen and partial positive Hydrogens. The electrostatic hydration energy released overcomes the crystal lattice energy.",
        "Polar water dipoles hydrate and separate the individual ions."
    ),
    (
        "In the formation of a sulfide ion (\\(S^{2-}\\)) from a neutral sulfur atom (\\(Z=16\\)), how many electrons are gained?",
        [("A", "2 electrons"), ("B", "1 electron"), ("C", "3 electrons"), ("D", "6 electrons")],
        "A",
        "Write electronic configuration of Sulfur.",
        "Neutral Sulfur has configuration (2, 8, 6). To achieve an octet (2, 8, 8), it must gain \\(8 - 6 = 2\\) electrons.",
        "A sulfur atom gains 2 electrons to form the sulfide anion \\(S^{2-}\\)."
    ),
    (
        "Which of the following represents an electrovalent linkage?",
        [("A", "\\(Ca^{2+} + O^{2-} \\rightarrow CaO\\)"), ("B", "\\(H \\cdot + \\cdot H \\rightarrow H_2\\)"), ("C", "\\(Cl \\cdot + \\cdot Cl \\rightarrow Cl_2\\)"), ("D", "\\(N \\equiv N\\)")],
        "A",
        "Distinguish ionic linkages from covalent linkages.",
        "The reaction between Calcium and Oxygen involves complete transfer of two electrons from \\(Ca\\) to \\(O\\), forming an electrovalent ionic lattice of \\(CaO\\).",
        "The formation of \\(CaO\\) represents an electrovalent linkage."
    ),
    (
        "What is the valency of Magnesium in magnesium compounds, and is it electropositive or electronegative?",
        [("A", "Electrovalency of 2, electropositive"), ("B", "Electrovalency of 1, electronegative"), ("C", "Covalency of 4, neutral"), ("D", "Electrovalency of 3, electronegative")],
        "A",
        "Examine the valence shell of Magnesium (\\(Z=12\\)).",
        "\\(Mg\\) has configuration (2, 8, 2). It loses 2 electrons to form \\(Mg^{2+}\\). Hence its electrovalency is 2 and it is electropositive.",
        "Magnesium exhibits an electrovalency of 2 and is electropositive."
    ),
    (
        "A neutral atom has electronic configuration (2, 8, 8, 1). To which group and family does it belong, and what ion does it form?",
        [("A", "Alkali metal, forms a univalent cation \\(M^+\\)"), ("B", "Halogen, forms a univalent anion \\(X^-\\)"), ("C", "Alkaline earth metal, forms \\(M^{2+}\\)"), ("D", "Noble gas, forms no ions")],
        "A",
        "Identify the element from its electronic configuration.",
        "Configuration (2, 8, 8, 1) has 1 valence electron in the N-shell (Potassium, \\(K\\)). It loses 1 electron easily to form \\(K^+\\).",
        "It is an alkali metal that forms a univalent cation \\(M^+\\)."
    ),
    (
        "What happens when Sodium metal is exposed to Chlorine gas?",
        [("A", "A vigorous reaction occurs forming white crystalline Sodium Chloride via electron transfer"), ("B", "A mixture of gases is formed without any chemical reaction"), ("C", "Sodium absorbs chlorine without electron exchange"), ("D", "Liquid hydrogen chloride is precipitated")],
        "A",
        "Recall the direct synthesis of sodium chloride.",
        "Sodium vigorously transfers its single valence electron to chlorine atoms, releasing significant heat and light to form stable ionic \\(NaCl\\).",
        "Sodium reacts vigorously with chlorine to form crystalline sodium chloride."
    ),
    (
        "Why is an ionic bond described as non-directional?",
        [("A", "The electrostatic field of an ion acts uniformly in all directions in space"), ("B", "The bond points only along the x-axis"), ("C", "Electrons oscillate between atoms in a circle"), ("D", "It can only be formed in liquids")],
        "A",
        "Analyze spatial characteristics of electrostatic fields.",
        "A spherical point charge exerts electrostatic attraction equally in all radial directions, unlike covalent bonds which require specific orbital overlap.",
        "The radial symmetry of electrostatic forces makes ionic bonds non-directional."
    ),
    (
        "Which of the following compounds is virtually INSOLUBLE in non-polar solvents like kerosene and petrol?",
        [("A", "Sodium Chloride (\\(NaCl\\))"), ("B", "Methane (\\(CH_4\\))"), ("C", "Carbon tetrachloride (\\(CCl_4\\))"), ("D", "Benzene (\\(C_6H_6\\))")],
        "A",
        "Apply the principle 'like dissolves like'.",
        "Ionic compounds like \\(NaCl\\) are held by strong ionic forces that non-polar hydrocarbons (kerosene) cannot overcome due to lack of dielectric screening.",
        "\\(NaCl\\) does not dissolve in non-polar solvents like kerosene."
    ),
    (
        "Which of the following statements about noble gases is INCORRECT?",
        [("A", "They actively transfer valence electrons to form ionic lattices"), ("B", "They have stable duplet or octet configurations"), ("C", "They exhibit zero valency under normal conditions"), ("D", "They exist as monoatomic gases in nature")],
        "A",
        "Review properties of Group 18 noble gases.",
        "Noble gases have complete outer shells (duplet for \\(He\\), octet for others) and do not naturally lose, gain, or share electrons to form standard ionic lattices.",
        "Noble gases do not actively form ionic lattices; statement A is incorrect."
    ),
    (
        "When an atom with 1 valence electron combines with an atom with 7 valence electrons, the ratio of ions in the resulting compound is:",
        [("A", "1:1"), ("B", "1:2"), ("C", "2:1"), ("D", "1:3")],
        "A",
        "Determine the stoichiometric ratio from valencies.",
        "The metal loses 1 electron (\\(M^+\\)) and the non-metal gains 1 electron (\\(X^-\\)). One cation balances one anion, giving a 1:1 formula \\(MX\\).",
        "The ratio of ions is 1:1."
    ),
    (
        "The energy required to completely separate one mole of a solid ionic compound into gaseous constituent ions is known as:",
        [("A", "Lattice energy"), ("B", "Ionization enthalpy"), ("C", "Electronegativity"), ("D", "Hydration enthalpy")],
        "A",
        "Define thermodynamic properties of ionic crystals.",
        "Lattice energy (or lattice enthalpy) is the measure of strength of electrostatic bonds in an ionic compound, defined as the energy required to break the crystal lattice into separated gaseous ions.",
        "This energy is defined as lattice energy."
    ),
    (
        "Which element among the following requires the LEAST energy to lose its outermost electron?",
        [("A", "Potassium (\\(K\\), \\(Z=19\\))"), ("B", "Sodium (\\(Na\\), \\(Z=11\\))"), ("C", "Magnesium (\\(Mg\\), \\(Z=12\\))"), ("D", "Aluminium (\\(Al\\), \\(Z=13\\))")],
        "A",
        "Compare atomic size and ionization energy.",
        "Potassium has 4 electron shells (2, 8, 8, 1). Its valence electron is furthest from the nucleus and heavily shielded, making its ionization energy lower than that of \\(Na\\), \\(Mg\\), or \\(Al\\).",
        "Potassium loses its outermost electron with the least energy."
    ),
    (
        "How many electrons does an atom of Nitrogen (\\(Z=7\\)) need to gain to achieve a stable octet, and what is the formula of its nitride ion?",
        [("A", "Gains 3 electrons to form \\(N^{3-}\\)"), ("B", "Gains 2 electrons to form \\(N^{2-}\\)"), ("C", "Loses 5 electrons to form \\(N^{5+}\\)"), ("D", "Gains 1 electron to form \\(N^-\\)")],
        "A",
        "Write the electronic configuration of Nitrogen.",
        "Nitrogen has configuration (2, 5). To attain an octet of 8, it must accept \\(8 - 5 = 3\\) electrons, resulting in the nitride anion \\(N^{3-}\\).",
        "Nitrogen gains 3 electrons to form the nitride ion \\(N^{3-}\\)."
    ),
    (
        "An aqueous solution of an unknown compound \\(Z\\) conducts electricity and turns red litmus blue. Which type of bonding is present in \\(Z\\)?",
        [("A", "Ionic bonding"), ("B", "Non-polar covalent bonding"), ("C", "Metallic bonding"), ("D", "Van der Waals bonding")],
        "A",
        "Analyze characteristics of the dissolved compound.",
        "Conduction in aqueous solution confirms the release of mobile ions. Turning red litmus blue indicates a basic substance (e.g., \\(NaOH\\) or metal oxide), which is formed through ionic bonding.",
        "The compound possesses ionic bonding."
    ),
]

# Foundation Vault (10 Qs: 889 - 898) - High difficulty & analytical reasoning
raw_13_4_1_found = [
    (
        "Two elements \\(A\\) and \\(B\\) have atomic numbers 12 and 17 respectively. What is the formula of the compound formed, the nature of the bond, and the total number of electrons transferred in forming one formula unit?",
        [("A", "\\(AB_2\\), Ionic bond, 2 electrons transferred"), ("B", "\\(A_2B\\), Covalent bond, 4 electrons shared"), ("C", "\\(AB\\), Ionic bond, 1 electron transferred"), ("D", "\\(A_2B_3\\), Covalent bond, 6 electrons transferred")],
        "A",
        "Analyze electronic configurations: \\(A\\) is \\(Mg\\) (2, 8, 2) and \\(B\\) is \\(Cl\\) (2, 8, 7).",
        "\\(A\\) must lose 2 electrons to form \\(A^{2+}\\). Each \\(B\\) atom can only accept 1 electron to form \\(B^-\\). Therefore, two \\(B\\) atoms are required per \\(A\\) atom. The formula is \\(AB_2\\) and exactly 2 valence electrons are transferred from \\(A\\) to the two \\(B\\) atoms.",
        "The compound is \\(AB_2\\), ionic, involving the transfer of 2 electrons."
    ),
    (
        "Consider three elements \\(P\\), \\(Q\\), and \\(R\\) with atomic numbers 8, 11, and 12. Which statement regarding their ionic combination is scientifically accurate?",
        [("A", "\\(Q\\) and \\(P\\) combine in a 2:1 ratio (\\(Q_2P\\)), while \\(R\\) and \\(P\\) combine in a 1:1 ratio (\\(RP\\))"), ("B", "\\(Q\\) and \\(P\\) combine in a 1:1 ratio, while \\(R\\) and \\(P\\) combine in a 1:2 ratio"), ("C", "\\(P\\) loses electrons to both \\(Q\\) and \\(R\\)"), ("D", "\\(Q\\) forms a divalent cation \\(Q^{2+}\\) while \\(R\\) forms a univalent cation \\(R^+\\)")],
        "A",
        "Identify elements: \\(P = O\\) (2, 6, valency 2), \\(Q = Na\\) (2, 8, 1, valency 1), \\(R = Mg\\) (2, 8, 2, valency 2).",
        "Oxygen requires 2 electrons (\\(O^{2-}\\)). With \\(Na^+\\), two sodium ions are required: \\(Na_2O\\) (2:1 ratio). With \\(Mg^{2+}\\), one magnesium ion balances one oxide ion: \\(MgO\\) (1:1 ratio).",
        "\\(Q_2P\\) is formed with \\(Q\\) and \\(RP\\) is formed with \\(R\\)."
    ),
    (
        "Which of the following best explains why molten \\(NaCl\\) conducts electricity, whereas pure liquid carbon tetrachloride (\\(CCl_4\\)) does NOT?",
        [("A", "\\(NaCl\\) dissociates into free mobile \\(Na^+\\) and \\(Cl^-\\) ions, whereas \\(CCl_4\\) consists of neutral covalent molecules"), ("B", "\\(NaCl\\) contains free delocalized valence electrons in the liquid state"), ("C", "\\(CCl_4\\) contains ions that are too massive to migrate toward electrodes"), ("D", "\\(NaCl\\) decomposes into metallic sodium vapor which conducts electricity")],
        "A",
        "Compare charge carriers in ionic versus covalent liquids.",
        "Conduction in liquids requires mobile charged species. In molten \\(NaCl\\), ions are liberated from the lattice and act as charge carriers. \\(CCl_4\\) is covalent with no ions or mobile electrons.",
        "Free ions in molten \\(NaCl\\) conduct current, while neutral \\(CCl_4\\) molecules cannot."
    ),
    (
        "An ionic compound \\(M_2O_3\\) contains oxide ions (\\(O^{2-}\\)). What is the electronic configuration of the neutral atom of metal \\(M\\) if \\(M\\) belongs to the 3rd period of the periodic table?",
        [("A", "2, 8, 3"), ("B", "2, 8, 2"), ("C", "2, 8, 1"), ("D", "2, 3")],
        "A",
        "Determine the oxidation state of \\(M\\) from the chemical formula \\(M_2O_3\\).",
        "Total negative charge of 3 oxide ions is \\(3 \\times (-2) = -6\\). For neutrality, 2 \\(M\\) ions must carry \\(+6\\), meaning each \\(M\\) is \\(M^{3+}\\). A 3rd period element forming \\(M^{3+}\\) has 3 valence electrons in the 3rd shell: (2, 8, 3), which is Aluminium.",
        "The neutral metal atom has electronic configuration (2, 8, 3)."
    ),
    (
        "Why is the formation of an ionic bond energetically favorable despite the energy consumed (endothermic) in removing an electron from a metal atom (ionization energy)?",
        [("A", "The immense lattice energy released during crystal formation far exceeds the net energy consumed during ionization"), ("B", "Electron gain by non-metals always releases thousands of kilojoules alone"), ("C", "Metal atoms spontaneously explode to lose electrons"), ("D", "Protons leave the nucleus to stabilize the lattice")],
        "A",
        "Examine the Born-Haber cycle and thermodynamic driving forces.",
        "Ionization is endothermic and electron affinity can be weakly exothermic, but the electrostatic condensation of gaseous ions into a solid 3D crystal lattice releases huge lattice energy, making the overall reaction strongly exothermic.",
        "Lattice energy release provides the net thermodynamic driving force."
    ),
    (
        "An element \\(E\\) forms an ionic chloride with formula \\(ECl_3\\). If \\(E\\) loses electrons to attain the configuration of Argon (2, 8, 8), what is the atomic number of neutral element \\(E\\)?",
        [("A", "21 (Scandium)"), ("B", "15 (Phosphorus)"), ("C", "13 (Aluminium)"), ("D", "18 (Argon)")],
        "A",
        "Analyze the charge on cation \\(E\\) and deduce atomic number.",
        "In \\(ECl_3\\), three chloride ions (\\(3 \\times -1 = -3\\)) require \\(E\\) to have a charge of \\(+3\\) (i.e. \\(E^{3+}\\)). If \\(E^{3+}\\) has the 18-electron configuration of Argon, the neutral atom had \\(18 + 3 = 21\\) electrons.",
        "The atomic number of element \\(E\\) is 21."
    ),
    (
        "Which of the following sequences correctly arranges the given ionic compounds in order of INCREASING magnitude of electrostatic lattice attraction, based on ionic charges and ionic sizes?",
        [("A", "\\(NaCl < MgCl_2 < MgO\\)"), ("B", "\\(MgO < MgCl_2 < NaCl\\)"), ("C", "\\(MgCl_2 < NaCl < MgO\\)"), ("D", "\\(MgO < NaCl < MgCl_2\\)")],
        "A",
        "Apply Coulomb's Law: \\(F \\propto \\frac{q_1 q_2}{r^2}\\).",
        "In \\(NaCl\\), ions are univalent (\\(+1, -1\\)). In \\(MgCl_2\\), magnesium is divalent (\\(+2, -1\\)). In \\(MgO\\), both ions are divalent (\\(+2, -2\\)), and \\(Mg^{2+}\\) and \\(O^{2-}\\) are small, yielding the highest product of charges (\\(|q_1 q_2| = 4\\)) and smallest internuclear distance.",
        "The correct order of increasing lattice attraction is \\(NaCl < MgCl_2 < MgO\\)."
    ),
    (
        "A student adds solid sodium chloride to two separate beakers: Beaker 1 containing distilled water, and Beaker 2 containing liquid kerosene. What observation and scientific deduction will be made?",
        [("A", "Dissolves in Beaker 1 because water is polar and hydrates ions; remains undissolved in Beaker 2 because kerosene cannot overcome lattice energy"), ("B", "Dissolves in both beakers equally because \\(NaCl\\) is a universal solute"), ("C", "Dissolves only in Beaker 2 because hydrocarbons react with sodium"), ("D", "Forms a gas in Beaker 1 and solidifies Beaker 2")],
        "A",
        "Compare polar versus non-polar solvent interactions with ionic lattices.",
        "Water has a high dielectric constant (\\(\\approx 80\\)) and polar dipoles that hydrate ions, attenuating their attraction. Kerosene has a low dielectric constant (\\(\\approx 2\\)) and cannot solvate ions.",
        "\\(NaCl\\) dissolves in water but remains insoluble in kerosene."
    ),
    (
        "Four elements have the following ionization energies: \\(W = 496\\text{ kJ/mol}\\), \\(X = 738\\text{ kJ/mol}\\), \\(Y = 1450\\text{ kJ/mol}\\), \\(Z = 2080\\text{ kJ/mol}\\). Which element will form an ionic compound with Chlorine most violently and spontaneously?",
        [("A", "Element \\(W\\)"), ("B", "Element \\(X\\)"), ("C", "Element \\(Y\\)"), ("D", "Element \\(Z\\)")],
        "A",
        "Relate ionization energy to metallic reactivity and ease of cation formation.",
        "A lower ionization energy signifies that outermost valence electrons are lost with minimal energy input, making the element the most electropositive and vigorously reactive toward halogens.",
        "Element \\(W\\) has the lowest ionization energy and reacts most violently."
    ),
    (
        "What is the total number of valence electrons involved in the formation of one formula unit of Calcium Nitride (\\(Ca_3N_2\\)), where \\(Ca\\) (Z=20) transfers valence electrons to \\(N\\) (Z=7)?",
        [("A", "6 electrons transferred (2 from each of 3 \\(Ca\\) atoms to 2 \\(N\\) atoms)"), ("B", "3 electrons transferred"), ("C", "4 electrons transferred"), ("D", "12 electrons transferred")],
        "A",
        "Balance electron loss and gain in \\(Ca_3N_2\\).",
        "Each Calcium atom (2, 8, 8, 2) loses 2 valence electrons. Three \\(Ca\\) atoms lose \\(3 \\times 2 = 6\\) electrons in total. Each Nitrogen atom (2, 5) needs 3 electrons to form \\(N^{3-}\\). Two \\(N\\) atoms accept \\(2 \\times 3 = 6\\) electrons.",
        "A total of 6 electrons are transferred in forming one unit of \\(Ca_3N_2\\)."
    ),
]

for idx, item in enumerate(raw_13_4_1_exam):
    questions.append(make_q(t13_4_1_code, t13_4_1_sub, 858 + idx, item[0], item[1], item[2], item[3], item[4], item[5], "exam", "easy" if idx < 10 else ("medium" if idx < 25 else "hard"), "understand" if idx < 12 else ("apply" if idx < 24 else "analyze")))

for idx, item in enumerate(raw_13_4_1_found):
    questions.append(make_q(t13_4_1_code, t13_4_1_sub, 889 + idx, item[0], item[1], item[2], item[3], item[4], item[5], "foundation", "hard", "analyze" if idx < 5 else "evaluate"))

# ==============================================================================
# TOPIC 13.4.2: Formation of NaCl (Na+ and Cl-), MgCl2, CaO
# Subtopic: Formation of NaCl (Na+ and Cl-), MgCl2, CaO
# Sequences: 938 to 968 (31 Exam Vault) + 969 to 978 (10 Foundation Vault)
# ==============================================================================
t13_4_2_sub = "Formation of NaCl (Na+ and Cl-), MgCl2, CaO"
t13_4_2_code = "MH-8-SCI-13-13.4.2"

raw_13_4_2_exam = [
    (
        "In the formation of Sodium Chloride (\\(NaCl\\)), how many electrons are transferred from a single Sodium atom to a single Chlorine atom?",
        [("A", "1 electron"), ("B", "2 electrons"), ("C", "3 electrons"), ("D", "4 electrons")],
        "A",
        "Examine the valence shells of \\(Na\\) and \\(Cl\\).",
        "\\(Na\\) (2, 8, 1) has 1 valence electron to lose, while \\(Cl\\) (2, 8, 7) needs exactly 1 electron to complete its octet. Thus, exactly 1 electron is transferred.",
        "Exactly 1 electron is transferred from \\(Na\\) to \\(Cl\\)."
    ),
    (
        "What is the chemical formula of the ionic compound formed between Magnesium (\\(Z=12\\)) and Chlorine (\\(Z=17\\))?",
        [("A", "\\(MgCl_2\\)"), ("B", "\\(MgCl\\)"), ("C", "\\(Mg_2Cl\\)"), ("D", "\\(Mg_2Cl_3\\)")],
        "A",
        "Determine the electrovalencies of Magnesium and Chlorine.",
        "Magnesium forms \\(Mg^{2+}\\) by losing 2 electrons. Each chlorine atom accepts only 1 electron to form \\(Cl^-\\). Hence, two \\(Cl^-\\) ions are required per \\(Mg^{2+}\\), yielding \\(MgCl_2\\).",
        "The formula of magnesium chloride is \\(MgCl_2\\)."
    ),
    (
        "In the ionic compound Calcium Oxide (\\(CaO\\)), what are the charges on the Calcium and Oxide ions respectively?",
        [("A", "\\(Ca^{2+}\\) and \\(O^{2-}\\)"), ("B", "\\(Ca^+\\) and \\(O^-\\)"), ("C", "\\(Ca^{2+}\\) and \\(O^-\\)",), ("D", "\\(Ca^{3+}\\) and \\(O^{2-}\\)")],
        "A",
        "Write electronic configurations of Calcium (\\(Z=20\\)) and Oxygen (\\(Z=8\\)).",
        "Calcium (2, 8, 8, 2) loses 2 electrons to become \\(Ca^{2+}\\). Oxygen (2, 6) gains 2 electrons to become \\(O^{2-}\\). Both attain stable noble gas octets.",
        "The ions in \\(CaO\\) are \\(Ca^{2+}\\) and \\(O^{2-}\\)."
    ),
    (
        "Which noble gas electronic configuration is acquired by the Magnesium ion (\\(Mg^{2+}\\)) in \\(MgCl_2\\)?",
        [("A", "Neon (2, 8)"), ("B", "Argon (2, 8, 8)"), ("C", "Helium (2)"), ("D", "Krypton (2, 8, 18, 8)")] ,
        "A",
        "Determine electron count of \\(Mg^{2+}\\).",
        "Neutral \\(Mg\\) has 12 electrons (2, 8, 2). Losing 2 electrons leaves 10 electrons with configuration (2, 8), which is identical to Neon.",
        "The \\(Mg^{2+}\\) ion has the configuration of Neon."
    ),
    (
        "Which noble gas electronic configuration is acquired by the Chloride ion (\\(Cl^-\\)) in \\(NaCl\\) and \\(MgCl_2\\)?",
        [("A", "Argon (2, 8, 8)"), ("B", "Neon (2, 8)"), ("C", "Helium (2)"), ("D", "Xenon (2, 8, 18, 18, 8)")],
        "A",
        "Determine electron count of \\(Cl^-\\).",
        "Neutral \\(Cl\\) has 17 electrons (2, 8, 7). Gaining 1 electron results in 18 electrons with configuration (2, 8, 8), which matches Argon.",
        "The \\(Cl^-\\) ion attains the configuration of Argon."
    ),
    (
        "In the formation of one formula unit of Calcium Oxide (\\(CaO\\)), how many total electrons are transferred?",
        [("A", "2 electrons"), ("B", "1 electron"), ("C", "4 electrons"), ("D", "8 electrons")],
        "A",
        "Balance electron transfer between \\(Ca\\) and \\(O\\).",
        "One \\(Ca\\) atom loses 2 electrons, which are both accepted directly by one \\(O\\) atom. Thus, 2 electrons are transferred.",
        "Two electrons are transferred in the formation of \\(CaO\\)."
    ),
    (
        "What is the ratio of cations to anions in the crystal lattice of Magnesium Chloride (\\(MgCl_2\\))?",
        [("A", "1 : 2"), ("B", "1 : 1"), ("C", "2 : 1"), ("D", "1 : 3")],
        "A",
        "Inspect the stoichiometric subscripts in \\(MgCl_2\\).",
        "For every 1 \\(Mg^{2+}\\) cation, there are 2 \\(Cl^-\\) anions to maintain electrical neutrality.",
        "The ratio of cations to anions is 1 : 2."
    ),
    (
        "Why is Calcium Oxide (\\(CaO\\)) also commonly known as quicklime categorized as an ionic compound?",
        [("A", "It consists of a continuous crystal lattice held by electrostatic forces between \\(Ca^{2+}\\) and \\(O^{2-}\\)"), ("B", "It consists of discrete covalent molecules sharing electron pairs"), ("C", "It is formed by hydrogen bonding between calcium and oxygen"), ("D", "It is a liquid metal at room temperature")],
        "A",
        "Recall bonding classification of metal oxides.",
        "Calcium is a strongly electropositive alkaline earth metal and Oxygen is an electronegative non-metal. The electron transfer creates \\(Ca^{2+}\\) and \\(O^{2-}\\) ions in an electrovalent lattice.",
        "\\(CaO\\) is ionic due to electrostatic attraction between \\(Ca^{2+}\\) and \\(O^{2-}\\)."
    ),
    (
        "What is the electronic configuration of Calcium (\\(Z=20\\)) before and after forming \\(Ca^{2+}\\) in \\(CaO\\)?",
        [("A", "Before: (2, 8, 8, 2); After: (2, 8, 8)"), ("B", "Before: (2, 8, 10); After: (2, 8, 8)"), ("C", "Before: (2, 8, 8, 2); After: (2, 8, 8, 1)"), ("D", "Before: (2, 8, 9, 1); After: (2, 8, 8)")],
        "A",
        "Write Bohr-Bury electronic configuration of Calcium.",
        "Neutral \\(Ca\\) has 20 electrons: (2, 8, 8, 2). Upon losing its two 4s valence electrons, \\(Ca^{2+}\\) has 18 electrons: (2, 8, 8).",
        "Before ionization: (2, 8, 8, 2); after ionization: (2, 8, 8)."
    ),
    (
        "Which of the following equations correctly illustrates the reduction step in the formation of \\(NaCl\\)?",
        [("A", "\\(Cl + e^- \\rightarrow Cl^-\\)"), ("B", "\\(Na \\rightarrow Na^+ + e^-\\)"), ("C", "\\(Na^+ + Cl^- \\rightarrow NaCl\\)"), ("D", "\\(2Na + Cl_2 \\rightarrow 2NaCl\\)")],
        "A",
        "Define reduction in terms of electron transfer.",
        "Reduction is the gain of electrons. Chlorine gains 1 electron to form the chloride anion: \\(Cl + e^- \\rightarrow Cl^-\\).",
        "The reduction step is \\(Cl + e^- \\rightarrow Cl^-\\)."
    ),
    (
        "Which of the following equations correctly illustrates the oxidation step in the formation of \\(MgCl_2\\)?",
        [("A", "\\(Mg \\rightarrow Mg^{2+} + 2e^-\\)"), ("B", "\\(Cl_2 + 2e^- \\rightarrow 2Cl^-\\)"), ("C", "\\(Mg^{2+} + 2Cl^- \\rightarrow MgCl_2\\)"), ("D", "\\(Mg + Cl_2 \\rightarrow MgCl_2\\)")],
        "A",
        "Define oxidation in terms of electron transfer.",
        "Oxidation is the loss of electrons. Magnesium loses 2 valence electrons: \\(Mg \\rightarrow Mg^{2+} + 2e^-\\).",
        "The oxidation step is \\(Mg \\rightarrow Mg^{2+} + 2e^-\\)."
    ),
    (
        "What is the total number of ions present in 3 formula units of \\(MgCl_2\\)?",
        [("A", "9 ions (3 \\(Mg^{2+}\\) and 6 \\(Cl^-\\))"), ("B", "6 ions"), ("C", "3 ions"), ("D", "12 ions")],
        "A",
        "Count ions per formula unit.",
        "Each unit of \\(MgCl_2\\) contains 1 \\(Mg^{2+}\\) and 2 \\(Cl^-\\) (total 3 ions). For 3 formula units, total ions = \\(3 \\times 3 = 9\\).",
        "There are 9 total ions in 3 formula units of \\(MgCl_2\\)."
    ),
    (
        "When Calcium metal reacts with Oxygen gas, the product formed is a white solid. What is its chemical name and physical state at room temperature?",
        [("A", "Calcium Oxide, crystalline solid with high melting point"), ("B", "Calcium Peroxide, volatile liquid"), ("C", "Calcium Hydroxide, neutral gas"), ("D", "Calcium Hydride, soft wax")],
        "A",
        "Identify physical characteristics of \\(CaO\\).",
        "\\(CaO\\) (quicklime) is an ionic crystalline solid with an extremely high melting point (\\(\\approx 2613^\\circ\\text{C}\\)).",
        "It is Calcium Oxide, a crystalline solid with a very high melting point."
    ),
    (
        "In the crystal lattice of table salt (\\(NaCl\\)), each \\(Na^+\\) ion is surrounded symmetrically by how many \\(Cl^-\\) ions (coordination number)?",
        [("A", "6 \\(Cl^-\\) ions"), ("B", "4 \\(Cl^-\\) ions"), ("C", "8 \\(Cl^-\\) ions"), ("D", "2 \\(Cl^-\\) ions")],
        "A",
        "Recall standard crystal structure of \\(NaCl\\).",
        "Sodium chloride has a face-centered cubic (FCC) lattice where each sodium cation is surrounded octahedrally by 6 chloride anions, and vice versa.",
        "Each \\(Na^+\\) ion is coordinated by 6 \\(Cl^-\\) ions."
    ),
    (
        "Why is a single molecule of \\(NaCl\\) or \\(CaO\\) not found as an independent discrete entity in the solid state?",
        [("A", "They exist as giant 3D crystal networks of repeating ions rather than separate isolated molecules"), ("B", "They evaporate instantly in air"), ("C", "They are continually changing into covalent gases"), ("D", "They contain no chemical bonds in solid state")],
        "A",
        "Understand giant ionic lattices.",
        "Ionic compounds do not consist of isolated pairs. Instead, millions of alternating cations and anions form an extended 3D crystal lattice extending throughout the macroscopic crystal.",
        "They exist as continuous 3D ionic lattices rather than discrete molecules."
    ),
    (
        "What is the total number of protons in a single formula unit of \\(NaCl\\) (\\(Z\\) of \\(Na = 11\\), \\(Z\\) of \\(Cl = 17\\))?",
        [("A", "28 protons"), ("B", "27 protons"), ("C", "29 protons"), ("D", "58 protons")],
        "A",
        "Sum the atomic numbers of constituent atoms.",
        "Number of protons = \\(Z(Na) + Z(Cl) = 11 + 17 = 28\\). Electron transfer does not alter the number of protons.",
        "There are 28 protons in one formula unit of \\(NaCl\\)."
    ),
    (
        "What is the total number of electrons in a single formula unit of \\(CaO\\) (\\(Z\\) of \\(Ca = 20\\), \\(Z\\) of \\(O = 8\\))?",
        [("A", "28 electrons"), ("B", "26 electrons"), ("C", "30 electrons"), ("D", "20 electrons")],
        "A",
        "Determine electron sum in neutral \\(CaO\\).",
        "In \\(CaO\\), \\(Ca^{2+}\\) has \\(20 - 2 = 18\\) electrons and \\(O^{2-}\\) has \\(8 + 2 = 10\\) electrons. Total electrons = \\(18 + 10 = 28\\).",
        "There are 28 electrons in a formula unit of \\(CaO\\)."
    ),
    (
        "What happens when quicklime (\\(CaO\\)) is treated with water?",
        [("A", "It undergoes a vigorous exothermic chemical reaction forming slaked lime \\(Ca(OH)_2\\)"), ("B", "It dissolves without releasing any heat"), ("C", "It decomposes into elemental Calcium metal and Oxygen gas"), ("D", "It forms solid \\(CaCl_2\\)")],
        "A",
        "Recall the reaction of calcium oxide with water.",
        "\\(CaO + H_2O \\rightarrow Ca(OH)_2 + \\text{Heat}\\). This is a highly exothermic combination reaction producing slaked lime.",
        "It vigorously reacts releasing heat to form Calcium Hydroxide."
    ),
    (
        "Which of the following compounds has the HIGHEST melting point due to having divalent ions on both sides (\\(+2\\) and \\(-2\\))?",
        [("A", "\\(CaO\\) (Calcium Oxide)"), ("B", "\\(NaCl\\) (Sodium Chloride)"), ("C", "\\(KCl\\) (Potassium Chloride)"), ("D", "\\(H_2O\\) (Ice)")],
        "A",
        "Compare electrostatic lattice energies based on ionic charges.",
        "\\(CaO\\) features \\(Ca^{2+}\\) and \\(O^{2-}\\), giving charge product \\(|(+2)(-2)| = 4\\), whereas \\(NaCl\\) and \\(KCl\\) have charge product \\(|(+1)(-1)| = 1\\). Thus \\(CaO\\) has much higher lattice energy and melting point (\\(> 2500^\\circ\\text{C}\\)).",
        "\\(CaO\\) has the highest melting point due to divalent ions."
    ),
    (
        "In the formation of \\(MgCl_2\\), why can ONE Magnesium atom NOT satisfy its octet by reacting with only ONE Chlorine atom?",
        [("A", "Magnesium must lose 2 electrons to form an octet, but one chlorine atom can accept only 1 electron"), ("B", "Chlorine needs 2 electrons to complete its octet"), ("C", "Magnesium gains electrons from chlorine"), ("D", "Chlorine is a metal and repels magnesium")],
        "A",
        "Analyze stoichiometry of electron transfer.",
        "\\(Mg\\) (2, 8, 2) has 2 electrons to donate. Since \\(Cl\\) (2, 8, 7) has space for only 1 electron, a single \\(Cl\\) atom would leave \\(Mg\\) with an incomplete outer shell. Two \\(Cl\\) atoms are required.",
        "Two chlorine atoms are required to accept both valence electrons from magnesium."
    ),
    (
        "Which test can distinguish solid \\(NaCl\\) from solid cane sugar (covalent sucrose)?",
        [("A", "Dissolve each in water and test electrical conductivity with a bulb; only \\(NaCl\\) solution conducts electricity and lights the bulb"), ("B", "Observe their color; sugar is blue and salt is red"), ("C", "Smell them; \\(NaCl\\) has a strong pungent odor"), ("D", "Neither dissolves in water")],
        "A",
        "Design a conductivity test for ionic vs covalent substances.",
        "Aqueous \\(NaCl\\) dissociates into mobile \\(Na^+\\) and \\(Cl^-\\) ions, conducting current. Sugar dissolves as neutral uncharged molecules and cannot conduct electricity.",
        "Testing aqueous electrical conductivity reliably distinguishes \\(NaCl\\) from sugar."
    ),
    (
        "What is the electronic configuration of the Oxide ion (\\(O^{2-}\\)) in \\(CaO\\)?",
        [("A", "2, 8 (Neon configuration)"), ("B", "2, 6"), ("C", "2, 8, 8 (Argon configuration)"), ("D", "2, 4")],
        "A",
        "Trace electron gain by oxygen.",
        "Neutral Oxygen has 8 electrons (2, 6). Gaining 2 electrons gives 10 electrons with configuration (2, 8), matching Neon.",
        "The configuration of \\(O^{2-}\\) is 2, 8."
    ),
    (
        "Which of the following compounds exhibits ionic bonding formed by a divalent metal and a monovalent non-metal?",
        [("A", "\\(MgCl_2\\)"), ("B", "\\(NaCl\\)"), ("C", "\\(CaO\\)"), ("D", "\\(CH_4\\)")],
        "A",
        "Classify compounds by electrovalencies.",
        "\\(Mg\\) is divalent (\\(+2\\)) and \\(Cl\\) is monovalent (\\(-1\\)). In \\(NaCl\\) both are monovalent. In \\(CaO\\) both are divalent.",
        "\\(MgCl_2\\) contains a divalent metal and a monovalent non-metal."
    ),
    (
        "What is the physical appearance and state of pure Sodium Chloride at room temperature?",
        [("A", "White crystalline solid"), ("B", "Colorless volatile liquid"), ("C", "Pungent greenish-yellow gas"), ("D", "Black amorphous powder")],
        "A",
        "Recall macroscopic properties of table salt.",
        "Pure \\(NaCl\\) forms colorless/white cubic crystals with a high melting point of \\(801^\\circ\\text{C}\\).",
        "\\(NaCl\\) is a white crystalline solid."
    ),
    (
        "Why does molten \\(MgCl_2\\) conduct electricity while solid \\(MgCl_2\\) does not?",
        [("A", "In molten state, thermal energy overcomes the lattice, allowing \\(Mg^{2+}\\) and \\(Cl^-\\) to move freely"), ("B", "Magnesium atoms change into electrons upon melting"), ("C", "Solid \\(MgCl_2\\) contains covalent bonds that break only when molten"), ("D", "Chlorine gas is generated continuously inside the solid")],
        "A",
        "Contrast ion mobility in solid vs liquid states.",
        "Melting destroys the rigid lattice. The resulting mobile \\(Mg^{2+}\\) and \\(Cl^-\\) ions carry electric current freely through the melt.",
        "Molten \\(MgCl_2\\) possesses mobile ions that conduct current."
    ),
    (
        "Which of the following is the correct representation of the electron dot symbol (Lewis symbol) for a neutral Magnesium atom (\\(Z=12\\))?",
        [("A", "\\(:Mg\\) (or \\(\\cdot Mg \\cdot\\), showing 2 valence dots)"), ("B", "\\(\\cdot Mg\\) (showing 1 dot)"), ("C", "\\(:Mg:\\) (showing 4 dots)"), ("D", "\\(\\cdot\\cdot Mg \\cdot\\cdot\\) (showing 6 dots)")],
        "A",
        "Recall rules for Lewis dot diagrams.",
        "Lewis electron dot symbols display only the outermost valence electrons. Magnesium (2, 8, 2) has 2 valence electrons, shown as two dots.",
        "Magnesium's Lewis symbol displays 2 valence dots."
    ),
    (
        "What is the formula of the ionic compound formed between Potassium (\\(K\\), \\(Z=19\\)) and Oxygen (\\(O\\), \\(Z=8\\))?",
        [("A", "\\(K_2O\\) (Potassium Oxide)"), ("B", "\\(KO\\)"), ("C", "\\(KO_2\\)"), ("D", "\\(K_2O_3\\)")],
        "A",
        "Determine the electrovalencies of \\(K\\) and \\(O\\).",
        "\\(K\\) loses 1 electron (\\(K^+\\)). \\(O\\) requires 2 electrons (\\(O^{2-}\\)). Two \\(K^+\\) ions balance one \\(O^{2-}\\), yielding \\(K_2O\\).",
        "The formula of potassium oxide is \\(K_2O\\)."
    ),
    (
        "When \\(MgCl_2\\) is dissolved in water, which ions are produced in solution?",
        [("A", "One \\(Mg^{2+}\\) ion and two \\(Cl^-\\) ions per formula unit"), ("B", "One \\(Mg^+\\) ion and one \\(Cl_2^-\\) ion"), ("C", "Neutral \\(Mg\\) atoms and \\(Cl_2\\) gas"), ("D", "One \\(Mg^{2+}\\) ion and one \\(Cl^{2-}\\) ion")],
        "A",
        "Write the dissociation equation of magnesium chloride in water.",
        "\\(MgCl_2(s) \\xrightarrow{H_2O} Mg^{2+}(aq) + 2Cl^-(aq)\\).",
        "Dissociation yields one \\(Mg^{2+}\\) and two \\(Cl^-\\) ions."
    ),
    (
        "In the formation of \\(NaCl\\), what is the oxidation state of Sodium before and after the reaction?",
        [("A", "Before: 0; After: \\(+1\\)"), ("B", "Before: \\(+1\\); After: 0"), ("C", "Before: 0; After: \\(-1\\)"), ("D", "Before: \\(+2\\); After: \\(+1\\)")],
        "A",
        "Assign oxidation numbers to elemental metal and ionic compound.",
        "Elemental sodium has an oxidation state of 0. After donating 1 valence electron to chlorine, its oxidation state becomes \\(+1\\).",
        "The oxidation state changes from 0 to \\(+1\\)."
    ),
    (
        "Which of the following pairs of ions are isoelectronic (have the exact same number of electrons) in \\(CaO\\)?",
        [("A", "Neither; \\(Ca^{2+}\\) has 18 electrons and \\(O^{2-}\\) has 10 electrons"), ("B", "Both have 18 electrons"), ("C", "Both have 10 electrons"), ("D", "Both have 20 electrons")],
        "A",
        "Compare electron counts of \\(Ca^{2+}\\) and \\(O^{2-}\\).",
        "\\(Ca^{2+}\\) has \\(20 - 2 = 18\\) electrons (Argon structure). \\(O^{2-}\\) has \\(8 + 2 = 10\\) electrons (Neon structure). They are NOT isoelectronic.",
        "\\(Ca^{2+}\\) has 18 electrons while \\(O^{2-}\\) has 10 electrons; they are not isoelectronic."
    ),
    (
        "What is the nature of the chemical bond in common table salt (\\(NaCl\\))?",
        [("A", "Pure ionic (electrovalent) bond"), ("B", "Pure non-polar covalent bond"), ("C", "Coordinate covalent bond"), ("D", "Hydrogen bond")],
        "A",
        "Classify bonding in \\(NaCl\\).",
        "The large electronegativity difference between alkali metal Sodium and halogen Chlorine leads to complete electron transfer, forming an ionic bond.",
        "Table salt is a classic ionic compound."
    ),
]

raw_13_4_2_found = [
    (
        "A student dissolves 1 mole of \\(NaCl\\) and 1 mole of \\(MgCl_2\\) in separate equal volumes of pure water. Assuming complete dissociation, what is the ratio of total mobile ions present in the \\(NaCl\\) solution to that in the \\(MgCl_2\\) solution?",
        [("A", "2 : 3"), ("B", "1 : 1"), ("C", "1 : 2"), ("D", "3 : 2")],
        "A",
        "Write the dissociation equations for both salts.",
        "1 mole of \\(NaCl\\) produces 1 mole of \\(Na^+\\) and 1 mole of \\(Cl^-\\) = 2 moles of ions. 1 mole of \\(MgCl_2\\) produces 1 mole of \\(Mg^{2+}\\) and 2 moles of \\(Cl^-\\) = 3 moles of ions. The ratio is 2 : 3.",
        "The ratio of total mobile ions is 2 : 3."
    ),
    (
        "Compare the lattice energies of \\(NaF\\), \\(NaCl\\), and \\(NaBr\\). Which of the following gives the correct decreasing order of lattice stability?",
        [("A", "\\(NaF > NaCl > NaBr\\)"), ("B", "\\(NaBr > NaCl > NaF\\)"), ("C", "\\(NaCl > NaF > NaBr\\)"), ("D", "\\(NaF > NaBr > NaCl\\)")],
        "A",
        "Analyze the effect of ionic radius on Coulombic attraction.",
        "All three have \\(+1\\) and \\(-1\\) charges. The halide ionic radius increases in the order \\(F^- < Cl^- < Br^-\\). As internuclear distance \\(r\\) increases, lattice energy (\\(\\propto 1/r\\)) decreases.",
        "The correct order is \\(NaF > NaCl > NaBr\\)."
    ),
    (
        "An element \\(M\\) forms an oxide \\(MO\\) and a chloride \\(MCl_2\\). If the oxide \\(MO\\) reacts vigorously with water to produce an alkaline solution that turns phenolphthalein pink, which element is \\(M\\)?",
        [("A", "Calcium (\\(Ca\\))"), ("B", "Carbon (\\(C\\))"), ("C", "Sulfur (\\(S\\))"), ("D", "Aluminium (\\(Al\\))")],
        "A",
        "Analyze the valency and chemical behavior of the oxide.",
        "Formula \\(MO\\) indicates \\(M\\) is divalent. The oxide is basic and reacts with water to form a strong alkaline hydroxide \\(M(OH)_2\\). Carbon and sulfur form acidic oxides; aluminium oxide is amphoteric and insoluble in water. Calcium fits all criteria (\\(CaO + H_2O \\rightarrow Ca(OH)_2\\)).",
        "The element \\(M\\) is Calcium."
    ),
    (
        "During electrolysis of molten \\(NaCl\\), what products are deposited or liberated at the cathode and anode respectively?",
        [("A", "Cathode: Sodium metal (\\(Na\\)); Anode: Chlorine gas (\\(Cl_2\\))"), ("B", "Cathode: Chlorine gas; Anode: Sodium metal"), ("C", "Cathode: Hydrogen gas; Anode: Oxygen gas"), ("D", "Cathode: Sodium hydroxide; Anode: Hydrogen gas")],
        "A",
        "Trace ion migration during electrolysis of a molten binary salt.",
        "Cations (\\(Na^+\\)) migrate to the negative cathode and gain electrons (reduction): \\(Na^+ + e^- \\rightarrow Na\\). Anions (\\(Cl^-\\)) migrate to the positive anode and lose electrons (oxidation): \\(2Cl^- \\rightarrow Cl_2 + 2e^-\\).",
        "Sodium is deposited at the cathode and chlorine gas is liberated at the anode."
    ),
    (
        "Why is Calcium Oxide (\\(CaO\\)) commonly used as a refractory lining material in industrial furnaces and kilns?",
        [("A", "Its intense electrostatic lattice gives it an exceptionally high melting point (\\(\\approx 2600^\\circ\\text{C}\\)) and thermal stability"), ("B", "It conducts heat extremely quickly to cool the furnace"), ("C", "It melts at low temperature to form a protective liquid glaze"), ("D", "It combusts in air to produce additional heat")],
        "A",
        "Connect crystal lattice strength with technological applications.",
        "The divalent \\(Ca^{2+}\\) and \\(O^{2-}\\) ions create a very high lattice enthalpy, making \\(CaO\\) capable of withstanding extreme furnace temperatures without melting or decomposing.",
        "Its extremely high melting point and thermal stability make \\(CaO\\) an ideal refractory material."
    ),
    (
        "A compound contains 28% metal \\(X\\) and 72% non-metal \\(Y\\) by mass. If \\(X\\) has atomic mass 24 and \\(Y\\) has atomic mass 35.5, what is the formula of the compound and its bonding type?",
        [("A", "\\(XY_2\\) (e.g. \\(MgCl_2\\)), Ionic bond"), ("B", "\\(XY\\), Covalent bond"), ("C", "\\(X_2Y\\), Ionic bond"), ("D", "\\(XY_3\\), Covalent bond")],
        "A",
        "Calculate mole ratio: Moles of \\(X = 28 / 24 \\approx 1.17\\); Moles of \\(Y = 71 / 35.5 = 2.0\\).",
        "Mole ratio \\(X : Y \\approx 1.17 : 2.0 \\approx 1 : 2\\). This corresponds to \\(MgCl_2\\), which is an ionic compound formed by complete electron transfer.",
        "The formula is \\(XY_2\\) and the bond is ionic."
    ),
    (
        "Which of the following statements regarding the dissolution of \\(NaCl\\) in water is thermodynamically ACCURATE?",
        [("A", "The dissolution is facilitated because the sum of the hydration enthalpies of \\(Na^+\\) and \\(Cl^-\\) overcomes the crystal lattice enthalpy"), ("B", "Lattice enthalpy is negative and releases energy to melt the salt"), ("C", "Water molecules chemically bond covalently to sodium ions"), ("D", "\\(NaCl\\) does not dissolve; it merely suspends")],
        "A",
        "Examine enthalpy of solution: \\(\\Delta H_{sol} = \\text{Lattice Enthalpy} + \\text{Hydration Enthalpy}\\).",
        "For an ionic salt to dissolve, the favorable ion-dipole hydration interactions with water must compensate for the energy required to break the lattice.",
        "Hydration enthalpy compensates for lattice enthalpy, enabling dissolution."
    ),
    (
        "In the solid state of \\(MgCl_2\\), each \\(Mg^{2+}\\) ion is surrounded by 6 \\(Cl^-\\) ions, but the chemical formula is \\(MgCl_2\\) rather than \\(MgCl_6\\). Why?",
        [("A", "Each \\(Cl^-\\) ion is simultaneously shared between 3 different \\(Mg^{2+}\\) ions, maintaining an overall 1:2 stoichiometric ratio"), ("B", "Four chlorine atoms are uncharged and not counted"), ("C", "The formula represents only the gaseous state"), ("D", "Magnesium loses only 1 electron to each of 6 chlorines")],
        "A",
        "Understand coordination number versus empirical formula in ionic networks.",
        "In crystal lattices, ions are shared among neighboring unit cells. If each \\(Mg^{2+}\\) touches 6 \\(Cl^-\\), each \\(Cl^-\\) must touch 3 \\(Mg^{2+}\\) (\\(6/3 = 2\\)), preserving the 1:2 ratio.",
        "Shared coordination in the lattice maintains the overall 1:2 empirical ratio."
    ),
    (
        "A sample of pure \\(NaCl\\) is heated from \\(25^\\circ\\text{C}\\) to \\(850^\\circ\\text{C}\\). How does its electrical conductivity change across this temperature range?",
        [("A", "It is zero in the solid state up to \\(801^\\circ\\text{C}\\), then abruptly surges upon melting into a highly conductive liquid"), ("B", "It decreases gradually as temperature rises"), ("C", "It remains completely zero even after melting"), ("D", "It conducts at room temperature and ceases to conduct when molten")],
        "A",
        "Relate phase change at melting point (\\(801^\\circ\\text{C}\\)) to conductivity.",
        "In the solid phase below \\(801^\\circ\\text{C}\\), ions are immobilized. At the melting point, the crystal structure collapses, releasing mobile ions that cause a sharp jump in conductivity.",
        "Conductivity is negligible in solid state and increases abruptly upon melting."
    ),
    (
        "An ionic solid \\(W\\) has the formula \\(M_3X_2\\). If the anion \\(X\\) has electronic configuration (2, 8), what is the valency of metal \\(M\\) and how many electrons did each \\(M\\) atom lose?",
        [("A", "Divalent cation \\(M^{2+}\\); each \\(M\\) atom lost 2 electrons"), ("B", "Trivalent cation \\(M^{3+}\\); each \\(M\\) atom lost 3 electrons"), ("C", "Univalent cation \\(M^+\\); each \\(M\\) atom lost 1 electron"), ("D", "Tetravalent cation \\(M^{4+}\\); each \\(M\\) atom lost 4 electrons")],
        "A",
        "Apply electroneutrality to \\(M_3X_2\\).",
        "Anion \\(X\\) having configuration (2, 8) with an original valence of 5 (e.g. Nitrogen) forms \\(X^{3-}\\). Two \\(X^{3-}\\) ions have total charge \\(-6\\). Three \\(M\\) cations must balance this with \\(+6\\), so each \\(M\\) carries \\(+2\\).",
        "\\(M\\) is a divalent cation \\(M^{2+}\\), having lost 2 electrons per atom."
    ),
]

for idx, item in enumerate(raw_13_4_2_exam):
    questions.append(make_q(t13_4_2_code, t13_4_2_sub, 938 + idx, item[0], item[1], item[2], item[3], item[4], item[5], "exam", "easy" if idx < 10 else ("medium" if idx < 25 else "hard"), "understand" if idx < 12 else ("apply" if idx < 24 else "analyze")))

for idx, item in enumerate(raw_13_4_2_found):
    questions.append(make_q(t13_4_2_code, t13_4_2_sub, 969 + idx, item[0], item[1], item[2], item[3], item[4], item[5], "foundation", "hard", "analyze" if idx < 5 else "evaluate"))

# ==============================================================================
# TOPIC 13.5.1: Sharing of electron pairs between non-metallic atoms
# Subtopic: Sharing of electron pairs between non-metallic atoms
# Sequences: 1024 to 1054 (31 Exam Vault) + 1055 to 1064 (10 Foundation Vault)
# ==============================================================================
t13_5_1_sub = "Sharing of electron pairs between non-metallic atoms"
t13_5_1_code = "MH-8-SCI-13-13.5.1"

raw_13_5_1_exam = [
    (
        "What type of chemical bond is formed when two atoms achieve stable configurations by mutually sharing electron pairs?",
        [("A", "Covalent bond"), ("B", "Ionic bond"), ("C", "Metallic bond"), ("D", "Hydrogen bond")],
        "A",
        "Define chemical bonding types.",
        "A covalent bond is defined as the chemical bond formed by the mutual sharing of one or more pairs of electrons between two atoms.",
        "Mutual sharing of electrons forms a covalent bond."
    ),
    (
        "Between which types of elements does covalent bonding typically occur?",
        [("A", "Between two non-metallic atoms"), ("B", "Between a reactive metal and a non-metal"), ("C", "Between two alkali metals"), ("D", "Between an inert gas and a halogen")],
        "A",
        "Examine electronegativities of combining atoms.",
        "Non-metallic atoms have high electronegativities and similar tendencies to attract electrons; neither can completely take electrons from the other, necessitating sharing.",
        "Covalent bonds typically form between two non-metallic atoms."
    ),
    (
        "How many electrons are shared in a SINGLE covalent bond?",
        [("A", "One pair (2 electrons)"), ("B", "Two pairs (4 electrons)"), ("C", "Three pairs (6 electrons)"), ("D", "One electron only")],
        "A",
        "Define a single covalent bond.",
        "A single covalent bond consists of one shared pair of electrons, with each participating atom contributing 1 electron.",
        "A single covalent bond comprises 2 shared electrons (1 pair)."
    ),
    (
        "How many electrons are shared in a DOUBLE covalent bond?",
        [("A", "Two pairs (4 electrons)"), ("B", "One pair (2 electrons)"), ("C", "Three pairs (6 electrons)"), ("D", "Four pairs (8 electrons)")],
        "A",
        "Define a double covalent bond.",
        "A double covalent bond involves two shared pairs of electrons (a total of 4 electrons), with each atom contributing 2 electrons.",
        "A double covalent bond comprises 4 shared electrons (2 pairs)."
    ),
    (
        "How many electrons are shared in a TRIPLE covalent bond?",
        [("A", "Three pairs (6 electrons)"), ("B", "Two pairs (4 electrons)"), ("C", "One pair (2 electrons)"), ("D", "Six pairs (12 electrons)")],
        "A",
        "Define a triple covalent bond.",
        "A triple covalent bond involves three shared electron pairs (total of 6 electrons), with each atom contributing 3 electrons.",
        "A triple covalent bond comprises 6 shared electrons (3 pairs)."
    ),
    (
        "How is a single covalent bond conventionally represented in chemical structural formulas?",
        [("A", "A single dash (\\(-\\)) between the two atomic symbols"), ("B", "A plus sign (\\(+\\))"), ("C", "An arrow (\\(\\rightarrow\\))"), ("D", "A double dash (\\(=\\))")],
        "A",
        "Recall standard chemical notation.",
        "A single dash (\\(-\\)) represents one shared electron pair connecting the two atoms, as in \\(H-H\\).",
        "A single dash represents a single covalent bond."
    ),
    (
        "What is the term for a pair of valence electrons that is NOT shared with another atom in a covalent molecule?",
        [("A", "Lone pair (non-bonding pair)"), ("B", "Bond pair"), ("C", "Shared pair"), ("D", "Valence hole")],
        "A",
        "Define electronic terminology in Lewis structures.",
        "Valence electron pairs that belong exclusively to one atom and do not participate in bonding are known as lone pairs or non-bonding pairs.",
        "An unshared valence electron pair is called a lone pair."
    ),
    (
        "Why do covalent compounds generally have LOWER melting and boiling points than ionic compounds?",
        [("A", "The intermolecular forces between neutral covalent molecules are weak and easily overcome by heat"), ("B", "The covalent bonds inside the molecules are very weak"), ("C", "Covalent compounds contain no electrons"), ("D", "Covalent compounds are always unstable gases")],
        "A",
        "Distinguish intramolecular bonds from intermolecular forces.",
        "While covalent bonds inside molecules are strong, the intermolecular forces (van der Waals forces) holding separate molecules together in a solid or liquid are relatively weak.",
        "Weak intermolecular forces account for the lower melting points of covalent compounds."
    ),
    (
        "Why are most covalent compounds POOR conductors of electricity in both liquid and aqueous states?",
        [("A", "They consist of electrically neutral molecules and lack free mobile ions"), ("B", "Their electrons are moving too fast to carry current"), ("C", "They react with water to form insulators"), ("D", "They contain too many protons")],
        "A",
        "Relate electrical conduction to presence of charge carriers.",
        "Pure covalent compounds contain neutral molecules with shared electrons localized in bonds. Without free mobile ions or electrons, they cannot conduct electricity.",
        "Absence of free ions makes covalent compounds poor conductors."
    ),
    (
        "In which type of solvent do non-polar covalent compounds typically dissolve most readily?",
        [("A", "Organic solvents like alcohol, benzene, and carbon tetrachloride"), ("B", "Pure water"), ("C", "Dilute hydrochloric acid"), ("D", "Molten sodium chloride")],
        "A",
        "Apply the solubility rule 'like dissolves like'.",
        "Non-polar covalent solutes dissolve well in non-polar or weakly polar organic solvents because the solute-solvent intermolecular interactions are compatible.",
        "Non-polar covalent compounds dissolve well in organic solvents."
    ),
    (
        "What is the physical state of most small covalent substances at standard room temperature?",
        [("A", "Gases or volatile liquids"), ("B", "Hard, high-melting crystalline solids"), ("C", "Dense malleable metals"), ("D", "Electrolytic plasmas")],
        "A",
        "Survey macroscopic states of small molecular covalent compounds.",
        "Substances like \\(H_2\\), \\(O_2\\), \\(N_2\\), \\(CH_4\\), and \\(CO_2\\) are gases, while \\(H_2O\\) and \\(Br_2\\) are liquids at room temperature due to weak intermolecular attractions.",
        "Most small covalent compounds exist as gases or volatile liquids."
    ),
    (
        "Which of the following molecules contains a DOUBLE covalent bond?",
        [("A", "Oxygen molecule (\\(O_2\\))"), ("B", "Hydrogen molecule (\\(H_2\\))"), ("C", "Chlorine molecule (\\(Cl_2\\))"), ("D", "Nitrogen molecule (\\(N_2\\))")],
        "A",
        "Determine the bond order of given diatomic molecules.",
        "Each oxygen atom (2, 6) shares two pairs of electrons to complete its octet, forming a double bond: \\(O=O\\).",
        "\\(O_2\\) contains a double covalent bond."
    ),
    (
        "Which of the following molecules contains a TRIPLE covalent bond?",
        [("A", "Nitrogen molecule (\\(N_2\\))"), ("B", "Oxygen molecule (\\(O_2\\))"), ("C", "Hydrogen molecule (\\(H_2\\))"), ("D", "Water molecule (\\(H_2O\\))")],
        "A",
        "Determine the bond order in \\(N_2\\).",
        "Each nitrogen atom (2, 5) needs 3 electrons to complete its octet. They share 3 pairs of electrons: \\(N \\equiv N\\).",
        "\\(N_2\\) contains a triple covalent bond."
    ),
    (
        "Which of the following molecules contains ONLY single covalent bonds?",
        [("A", "Methane (\\(CH_4\\))"), ("B", "Oxygen (\\(O_2\\))"), ("C", "Carbon dioxide (\\(CO_2\\))"), ("D", "Nitrogen (\\(N_2\\))")],
        "A",
        "Examine the bonding in methane.",
        "Carbon shares 1 electron pair with each of 4 separate hydrogen atoms, forming 4 single covalent bonds (\\(C-H\\)).",
        "Methane contains four single covalent bonds."
    ),
    (
        "What is the total number of shared electron pairs in a molecule of Carbon Dioxide (\\(O=C=O\\))?",
        [("A", "4 shared pairs (8 electrons total)"), ("B", "2 shared pairs"), ("C", "6 shared pairs"), ("D", "8 shared pairs")],
        "A",
        "Count bonds in \\(O=C=O\\).",
        "The central carbon forms two double covalent bonds, one with each oxygen atom. Each double bond has 2 shared pairs; \\(2 + 2 = 4\\) shared pairs.",
        "Carbon dioxide has 4 shared pairs of electrons."
    ),
    (
        "How does bond length compare between a single, double, and triple bond formed between the same two atoms (e.g. \\(C-C\\), \\(C=C\\), \\(C \\equiv C\\))?",
        [("A", "Single bond is longest, triple bond is shortest"), ("B", "Triple bond is longest, single bond is shortest"), ("C", "All three have identical bond lengths"), ("D", "Double bond is the longest")],
        "A",
        "Relate bond order to bond length.",
        "Sharing more electron pairs pulls the two atomic nuclei closer together with greater attractive force, decreasing the internuclear distance.",
        "The single bond is the longest and the triple bond is the shortest."
    ),
    (
        "How does bond strength compare between a single, double, and triple bond between the same two atoms?",
        [("A", "Triple bond is strongest, single bond is weakest"), ("B", "Single bond is strongest, triple bond is weakest"), ("C", "All three require identical energy to break"), ("D", "Double bond is the strongest")],
        "A",
        "Relate bond order to bond dissociation energy.",
        "More shared electron pairs create greater electrostatic attraction between the nuclei and the bonding electrons, requiring more energy to dissociate.",
        "A triple bond is the strongest among the three."
    ),
    (
        "Why is nitrogen gas (\\(N_2\\)) remarkably unreactive and inert at room temperature?",
        [("A", "The triple bond between nitrogen atoms has extremely high bond dissociation energy"), ("B", "Nitrogen atoms have no electrons"), ("C", "Nitrogen is a noble gas"), ("D", "Nitrogen atoms repel each other")],
        "A",
        "Analyze the chemical stability of \\(N_2\\).",
        "Breaking the strong \\(N \\equiv N\\) triple bond requires \\(\\approx 945\\text{ kJ/mol}\\) of energy, which is not available at ambient conditions.",
        "High triple bond dissociation energy makes nitrogen inert at room temperature."
    ),
    (
        "When two atoms of the SAME non-metallic element combine (such as in \\(Cl_2\\) or \\(H_2\\)), the covalent bond formed is:",
        [("A", "Non-polar covalent (electrons shared equally)"), ("B", "Polar covalent"), ("C", "Ionic"), ("D", "Coordinate")],
        "A",
        "Define non-polar covalent bonds.",
        "When the combining atoms are identical, their electronegativities are equal, so the bonding electron pair is shared symmetrically midway between the two nuclei.",
        "A bond between identical atoms is non-polar covalent."
    ),
    (
        "What causes a covalent bond to become POLAR (as in \\(HCl\\) or \\(H_2O\\))?",
        [("A", "A difference in electronegativity causes the shared electron pair to shift closer to the more electronegative atom"), ("B", "One atom completely loses an electron into the air"), ("C", "Electrons stop moving"), ("D", "Both atoms become cations")],
        "A",
        "Define polar covalent bonds.",
        "When non-metals have unequal electronegativities, the more electronegative atom pulls the shared electron density closer, acquiring a partial negative charge (\\(\\delta^-\\)) while the other acquires \\(\\delta^+\\).",
        "Electronegativity differences produce polarity in covalent bonds."
    ),
    (
        "Which of the following compounds is a liquid at room temperature due to intermolecular hydrogen bonding despite being covalent?",
        [("A", "Water (\\(H_2O\\))"), ("B", "Methane (\\(CH_4\\))"), ("C", "Hydrogen (\\(H_2\\))"), ("D", "Oxygen (\\(O_2\\))")],
        "A",
        "Analyze anomalous physical properties of water.",
        "Water has polar \\(O-H\\) bonds that form intermolecular hydrogen bonds between molecules, raising its boiling point to \\(100^\\circ\\text{C}\\) so that it remains liquid at room temperature.",
        "Water is a liquid at room temperature due to polar intermolecular attractions."
    ),
    (
        "How many total covalent bonds does a central Carbon atom always form in stable neutral organic compounds?",
        [("A", "4 bonds (tetravalency)"), ("B", "2 bonds"), ("C", "1 bond"), ("D", "6 bonds")],
        "A",
        "Recall the valency of Carbon (\\(Z=6\\)).",
        "Carbon has electronic configuration (2, 4) and needs 4 electrons to complete its octet. It forms 4 covalent bonds, exhibiting tetravalency.",
        "Carbon exhibits tetravalency, forming 4 covalent bonds."
    ),
    (
        "In a Lewis dot structure, what do the dots placed between two atomic symbols represent?",
        [("A", "Shared pairs of bonding electrons"), ("B", "Protons in the nucleus"), ("C", "Radioactive particles"), ("D", "Inner shell electrons")],
        "A",
        "Interpret Lewis structure conventions.",
        "Dots placed directly in the region between two atomic symbols represent the valence electrons shared to form chemical bonds.",
        "Dots between symbols represent shared bonding electrons."
    ),
    (
        "Which of the following is an example of a solid covalent compound with a giant network structure?",
        [("A", "Diamond (allotrope of Carbon)"), ("B", "Sodium chloride"), ("C", "Ice"), ("D", "Methane")],
        "A",
        "Differentiate molecular covalent from giant covalent networks.",
        "In diamond, each carbon atom is covalently bonded to four other carbon atoms in a rigid 3D giant network, resulting in extreme hardness and a very high melting point.",
        "Diamond is a giant network solid held by covalent bonds."
    ),
    (
        "What is the valency of Chlorine in a covalent \\(Cl_2\\) molecule?",
        [("A", "1 (monovalent)"), ("B", "2"), ("C", "7"), ("D", "0")],
        "A",
        "Determine the covalency of chlorine.",
        "Each chlorine atom shares 1 electron pair with the other to complete its octet. Its covalency is 1.",
        "Chlorine has a covalency of 1."
    ),
    (
        "Why does wax (a mixture of solid covalent hydrocarbons) melt at a low temperature compared to common salt (\\(NaCl\\))?",
        [("A", "Wax molecules are held by weak intermolecular forces, while \\(NaCl\\) is held by strong ionic bonds"), ("B", "Wax contains no chemical bonds"), ("C", "Salt molecules are smaller than wax molecules"), ("D", "Wax is an ionic compound")],
        "A",
        "Compare intermolecular forces in covalent wax versus ionic lattice energy in salt.",
        "Melting wax requires breaking only weak van der Waals forces between neutral hydrocarbon chains, whereas melting \\(NaCl\\) requires breaking strong ionic bonds.",
        "Weak intermolecular forces allow wax to melt at low temperatures."
    ),
    (
        "Which of the following is true regarding the directional nature of covalent bonds?",
        [("A", "Covalent bonds are directional because orbitals overlap along specific orientations in space"), ("B", "Covalent bonds are non-directional like ionic bonds"), ("C", "Covalent bonds change direction randomly every second"), ("D", "Covalent bonds point only toward the center of the Earth")],
        "A",
        "Analyze spatial orientation of covalent bonds.",
        "Covalent bonds result from the overlap of atomic orbitals in specific geometric orientations, giving covalent molecules definite shapes and bond angles.",
        "Covalent bonds are directional, conferring definite molecular geometries."
    ),
    (
        "Which of the following statements about covalent compounds is FALSE?",
        [("A", "They conduct electricity efficiently in the solid state"), ("B", "They are formed by the mutual sharing of electrons"), ("C", "They have lower melting points than ionic compounds"), ("D", "They are generally composed of non-metallic elements")],
        "A",
        "Identify incorrect statement among properties of covalent compounds.",
        "Covalent compounds do not have free ions or delocalized electrons in the solid state and are electrical insulators. Statement A is false.",
        "Covalent compounds do not conduct electricity in the solid state."
    ),
    (
        "How many electrons must an atom of Oxygen (\\(Z=8\\)) share to achieve a stable octet?",
        [("A", "2 electrons"), ("B", "1 electron"), ("C", "4 electrons"), ("D", "6 electrons")],
        "A",
        "Determine the covalency of Oxygen.",
        "Oxygen (2, 6) has 6 valence electrons and needs 2 more. By contributing 2 electrons to share with another atom, it completes its octet.",
        "Oxygen contributes 2 electrons for sharing."
    ),
    (
        "What is the covalency of Hydrogen in all standard molecular compounds?",
        [("A", "1"), ("B", "2"), ("C", "0"), ("D", "4")],
        "A",
        "Examine the valence requirement of Hydrogen.",
        "Hydrogen (\\(Z=1\\)) has 1 electron and needs 1 more to complete its stable duplet (like Helium). It forms 1 covalent bond.",
        "Hydrogen has a covalency of 1."
    ),
    (
        "In the formation of a covalent bond between two identical atoms, what happens to the potential energy of the system as they approach each other to their optimal bond length?",
        [("A", "The potential energy decreases to a minimum, establishing a stable molecule"), ("B", "The potential energy increases to infinity"), ("C", "The potential energy remains unchanged"), ("D", "The potential energy oscillates continuously")],
        "A",
        "Recall the potential energy curve of covalent bond formation.",
        "As atoms approach, attractive forces between nuclei and electrons lower the potential energy until the equilibrium bond length is reached, where potential energy is minimized.",
        "Potential energy decreases to a minimum at the bond distance."
    ),
]

raw_13_5_1_found = [
    (
        "Why does sugar (\\(C_{12}H_{22}O_{11}\\)) dissolve readily in water even though it is a covalent compound, while naphthalene (\\(C_{10}H_8\\)) remains completely insoluble in water?",
        [("A", "Sugar molecules contain numerous polar \\(-OH\\) groups that form extensive hydrogen bonds with water dipoles, whereas naphthalene is purely non-polar"), ("B", "Sugar breaks down into carbon and hydrogen ions in water"), ("C", "Sugar is actually an electrovalent salt of carbon"), ("D", "Naphthalene reacts chemically with water to produce a protective crust")],
        "A",
        "Analyze molecular polarity and hydrogen bonding in covalent solutes.",
        "Water is a polar solvent. Sugar contains multiple hydroxyl (\\(-OH\\)) groups capable of forming hydrogen bonds with water molecules. Naphthalene has only non-polar \\(C-H\\) and \\(C-C\\) bonds.",
        "Polar \\(-OH\\) groups in sugar form hydrogen bonds with water, promoting solubility."
    ),
    (
        "Molecules \\(A_2\\), \\(B_2\\), and \\(C_2\\) have single, double, and triple covalent bonds respectively. If all three elements belong to the 2nd period of the periodic table, which statement is scientifically ACCURATE regarding their chemical reactivity and bond dissociation energy?",
        [("A", "\\(C_2\\) has the highest bond dissociation energy and the shortest bond length, making it the least reactive under ambient conditions"), ("B", "\\(A_2\\) has the highest bond dissociation energy because single bonds are strongest"), ("C", "\\(B_2\\) has the longest bond length among all three"), ("D", "All three molecules possess identical bond dissociation energies")],
        "A",
        "Relate bond order to bond length and dissociation energy for \\(F_2\\), \\(O_2\\), \\(N_2\\).",
        "\\(A_2 = F_2\\) (single), \\(B_2 = O_2\\) (double), \\(C_2 = N_2\\) (triple). Higher bond order means more shared electron pairs, shorter bond length, and much higher bond dissociation energy (\\(N_2 \\approx 945\\text{ kJ/mol}\\)).",
        "\\(C_2\\) with a triple bond has the shortest length and highest dissociation energy."
    ),
    (
        "Both \\(CO_2\\) and \\(SiO_2\\) have similar chemical formulas, but \\(CO_2\\) is a gas at room temperature (boiling point \\(-78^\\circ\\text{C}\\)) whereas \\(SiO_2\\) (quartz/sand) is a hard solid that melts above \\(1700^\\circ\\text{C}\\). What structural difference explains this dramatic contrast?",
        [("A", "\\(CO_2\\) consists of discrete small molecules held by weak van der Waals forces, whereas \\(SiO_2\\) forms a continuous 3D giant covalent network"), ("B", "\\(CO_2\\) is an ionic compound that evaporates easily"), ("C", "\\(SiO_2\\) contains metallic bonds between silicon atoms"), ("D", "Silicon atoms do not form covalent bonds with oxygen")],
        "A",
        "Differentiate molecular covalent compounds from giant covalent network lattices.",
        "Carbon forms double bonds with oxygen to produce small discrete \\(O=C=O\\) molecules. Silicon, having a larger radius, cannot effectively form stable double bonds with oxygen and instead forms single \\(Si-O\\) bonds in a giant 3D tetrahedral network.",
        "\\(CO_2\\) is molecular whereas \\(SiO_2\\) is a giant 3D covalent network."
    ),
    (
        "A substance \\(X\\) has a melting point of \\(114^\\circ\\text{C}\\), is insoluble in water, dissolves in carbon disulfide, and does not conduct electricity in either solid or liquid state. What type of bonding and crystal structure does \\(X\\) possess?",
        [("A", "Non-polar covalent bonding with a molecular lattice"), ("B", "Ionic bonding with an electrovalent lattice"), ("C", "Metallic bonding with delocalized electron sea"), ("D", "Giant covalent network lattice like diamond")],
        "A",
        "Correlate physical properties with bonding classification.",
        "Low melting point, insolubility in water, solubility in non-polar organic solvent (\\(CS_2\\)), and complete lack of electrical conductivity are diagnostic hallmarks of non-polar molecular covalent substances (such as solid Sulfur, \\(S_8\\)).",
        "Substance \\(X\\) possesses non-polar covalent molecular bonding."
    ),
    (
        "Why do covalent bonds have definite spatial orientations (bond angles) leading to specific molecular geometries (e.g., bent in \\(H_2O\\), tetrahedral in \\(CH_4\\)), whereas ionic bonds do not?",
        [("A", "Covalent bonds involve the directional overlap of specific atomic orbitals, and electron pairs repel each other to maximize distance"), ("B", "Ionic compounds have no electrons"), ("C", "Covalent bonds are magnetic while ionic bonds are not"), ("D", "Hydrogen atoms always push other atoms in a straight line")],
        "A",
        "Examine orbital hybridization and VSEPR theory basics.",
        "Covalent bonds are formed by directional overlap of valence orbitals. The electron pairs (bonding and lone pairs) repel each other and arrange themselves in 3D space to minimize repulsion, creating fixed bond angles.",
        "Directional orbital overlap and electron pair repulsion create fixed bond angles."
    ),
    (
        "Consider the molecules \\(CCl_4\\) (Carbon tetrachloride) and \\(NaCl\\) (Sodium chloride). Both contain chlorine. Which of the following experimental procedures will confirm the presence of chloride ions in aqueous medium?",
        [("A", "Add \\(AgNO_3\\) solution; \\(NaCl\\) immediately produces a white precipitate of \\(AgCl\\), while \\(CCl_4\\) produces no precipitate"), ("B", "Both produce a white precipitate of \\(AgCl\\) immediately"), ("C", "Only \\(CCl_4\\) produces a white precipitate"), ("D", "Neither reacts with \\(AgNO_3\\)")],
        "A",
        "Differentiate ionic chloride from covalently bound chlorine.",
        "\\(NaCl\\) dissociates into free \\(Cl^-\\) ions which react with \\(Ag^+\\) to form insoluble \\(AgCl\\). In \\(CCl_4\\), chlorine atoms are covalently bonded to carbon and no free \\(Cl^-\\) ions exist in solution.",
        "Only ionic \\(NaCl\\) precipitates \\(AgCl\\) with silver nitrate."
    ),
    (
        "An element \\(Z\\) forms a molecule \\(Z_2\\) containing 14 total electrons. What is the bond order between the two \\(Z\\) atoms and how many lone pairs exist in the molecule?",
        [("A", "Triple bond (bond order 3), with 2 lone pairs (1 on each atom)"), ("B", "Double bond (bond order 2), with 4 lone pairs"), ("C", "Single bond (bond order 1), with 6 lone pairs"), ("D", "Single bond, with zero lone pairs")],
        "A",
        "Identify the diatomic molecule with 14 electrons.",
        "Total 14 electrons corresponds to Nitrogen (\\(Z=7\\), \\(N_2\\)). Each nitrogen shares 3 electron pairs (triple bond, bond order 3) and retains 1 lone pair of valence electrons, giving 2 lone pairs total.",
        "The molecule is \\(N_2\\), possessing a triple bond and 2 lone pairs."
    ),
    (
        "Why is diamond an electrical insulator while graphite (another covalent allotrope of carbon) conducts electricity?",
        [("A", "In diamond, all 4 valence electrons of each carbon are locked in single covalent bonds; in graphite, each carbon bonds to only 3 carbons, leaving 1 free delocalized electron per atom"), ("B", "Diamond is ionic while graphite is metallic"), ("C", "Graphite contains mobile positive ions"), ("D", "Diamond contains no carbon atoms")],
        "A",
        "Compare electronic structures of diamond and graphite.",
        "In diamond, \\(sp^3\\) bonding locks all 4 valence electrons in localized bonds. In graphite, \\(sp^2\\) bonding leaves one unhybridized p-electron per carbon free to delocalize across hexagonal planar sheets, carrying electric current.",
        "Delocalized electrons in graphite conduct electricity, whereas diamond has no free electrons."
    ),
    (
        "What is the total number of non-bonding valence electrons (lone pair electrons) in a molecule of Chlorine gas (\\(Cl_2\\))?",
        [("A", "12 electrons (6 lone pairs)"), ("B", "6 electrons (3 lone pairs)"), ("C", "2 electrons (1 lone pair)"), ("D", "14 electrons")],
        "A",
        "Count lone pairs in \\(Cl_2\\).",
        "Each chlorine atom (2, 8, 7) has 7 valence electrons. One electron is shared in the single bond. The remaining 6 valence electrons on each atom exist as 3 lone pairs. Total lone pair electrons = \\(6 + 6 = 12\\).",
        "There are 12 non-bonding valence electrons (6 lone pairs) in \\(Cl_2\\)."
    ),
    (
        "Two non-metallic elements \\(X\\) and \\(Y\\) have electronegativities of 2.1 and 3.0 respectively. What type of bond will form between \\(X\\) and \\(Y\\), and which atom will acquire a partial negative charge (\\(\\delta^-\\))?",
        [("A", "Polar covalent bond; atom \\(Y\\) acquires a partial negative charge"), ("B", "Pure ionic bond; atom \\(X\\) becomes a cation"), ("C", "Non-polar covalent bond; both atoms have zero partial charge"), ("D", "Metallic bond with mobile electrons")],
        "A",
        "Evaluate electronegativity difference (\\(\\Delta EN\\)).",
        "\\(\\Delta EN = 3.0 - 2.1 = 0.9\\). This moderate difference produces a polar covalent bond. The more electronegative atom \\(Y\\) pulls the bonding pair closer, gaining a partial negative charge (\\(\\delta^-\\)).",
        "A polar covalent bond forms with atom \\(Y\\) carrying the partial negative charge."
    ),
]

for idx, item in enumerate(raw_13_5_1_exam):
    questions.append(make_q(t13_5_1_code, t13_5_1_sub, 1024 + idx, item[0], item[1], item[2], item[3], item[4], item[5], "exam", "easy" if idx < 10 else ("medium" if idx < 25 else "hard"), "understand" if idx < 12 else ("apply" if idx < 24 else "analyze")))

for idx, item in enumerate(raw_13_5_1_found):
    questions.append(make_q(t13_5_1_code, t13_5_1_sub, 1055 + idx, item[0], item[1], item[2], item[3], item[4], item[5], "foundation", "hard", "analyze" if idx < 5 else "evaluate"))

# ==============================================================================
# TOPIC 13.5.2: Formation of H2, Cl2 (single bond), O2 (double bond), N2 (triple bond), H2O, CH4
# Subtopic: Formation of H2, Cl2 (single bond), O2 (double bond), N2 (triple bond), H2O, CH4
# Sequences: 1098 to 1128 (31 Exam Vault) + 1129 to 1138 (10 Foundation Vault)
# ==============================================================================
t13_5_2_sub = "Formation of H2, Cl2 (single bond), O2 (double bond), N2 (triple bond), H2O, CH4"
t13_5_2_code = "MH-8-SCI-13-13.5.2"

raw_13_5_2_exam = [
    (
        "In the formation of a Hydrogen molecule (\\(H_2\\)), how many electrons are shared between the two Hydrogen atoms?",
        [("A", "1 pair (2 electrons)"), ("B", "2 pairs (4 electrons)"), ("C", "3 pairs (6 electrons)"), ("D", "Zero electrons")],
        "A",
        "Examine the valence shell of Hydrogen (\\(Z=1\\)).",
        "Each hydrogen atom has 1 electron and needs 1 more to complete its Helium duplet. The two atoms share their single electrons, forming one single bond: \\(H-H\\).",
        "One pair of electrons is shared in \\(H_2\\)."
    ),
    (
        "Which noble gas electronic configuration is attained by both Hydrogen atoms in a stable \\(H_2\\) molecule?",
        [("A", "Helium (duplet of 2 electrons)"), ("B", "Neon (octet of 8 electrons)"), ("C", "Argon (octet of 8 electrons)"), ("D", "Hydrogen remains with 1 electron")],
        "A",
        "Identify the stable configuration for period 1 elements.",
        "Hydrogen has only a K-shell, whose maximum capacity is 2 electrons. Sharing 1 electron pair gives each hydrogen atom the complete duplet configuration of Helium.",
        "Hydrogen attains the duplet configuration of Helium."
    ),
    (
        "What type of bond connects the two Chlorine atoms in a Chlorine molecule (\\(Cl_2\\))?",
        [("A", "Single covalent bond"), ("B", "Double covalent bond"), ("C", "Triple covalent bond"), ("D", "Ionic bond")],
        "A",
        "Write electronic configuration of Chlorine (\\(Z=17\\)).",
        "\\(Cl\\) has 7 valence electrons (2, 8, 7). Sharing 1 pair of electrons satisfies the octet for both atoms, forming a single covalent bond: \\(Cl-Cl\\).",
        "A single covalent bond connects the chlorine atoms in \\(Cl_2\\)."
    ),
    (
        "How many shared electron pairs and how many total unshared lone pairs are present in a molecule of Oxygen (\\(O_2\\))?",
        [("A", "2 shared pairs and 4 lone pairs"), ("B", "1 shared pair and 6 lone pairs"), ("C", "3 shared pairs and 2 lone pairs"), ("D", "4 shared pairs and 0 lone pairs")],
        "A",
        "Examine the Lewis structure of \\(O_2\\).",
        "Each Oxygen atom (2, 6) contributes 2 electrons to form a double bond (2 shared pairs). Each Oxygen retains 4 non-bonding electrons (2 lone pairs per atom, total 4 lone pairs).",
        "\\(O_2\\) has 2 shared bonding pairs and 4 unshared lone pairs."
    ),
    (
        "How many covalent bonds are present between the two Nitrogen atoms in a Nitrogen molecule (\\(N_2\\))?",
        [("A", "3 covalent bonds (triple bond)"), ("B", "2 covalent bonds (double bond)"), ("C", "1 covalent bond (single bond)"), ("D", "4 covalent bonds")],
        "A",
        "Write electronic configuration of Nitrogen (\\(Z=7\\)).",
        "Nitrogen (2, 5) needs 3 electrons to complete its octet. Two nitrogen atoms share 3 pairs of electrons, forming a triple bond: \\(N \\equiv N\\).",
        "A triple covalent bond is present in \\(N_2\\)."
    ),
    (
        "In a molecule of Water (\\(H_2O\\)), how many single covalent bonds are formed by the central Oxygen atom?",
        [("A", "2 single covalent bonds"), ("B", "1 double bond"), ("C", "3 single bonds"), ("D", "4 single bonds")],
        "A",
        "Trace bonding in \\(H_2O\\).",
        "Oxygen (2, 6) shares 1 electron with the first hydrogen atom and 1 electron with the second hydrogen atom, forming two separate single \\(O-H\\) covalent bonds.",
        "Oxygen forms 2 single covalent bonds in water."
    ),
    (
        "How many lone pairs of electrons remain on the Oxygen atom in a Water molecule (\\(H_2O\\))?",
        [("A", "2 lone pairs (4 non-bonding electrons)"), ("B", "1 lone pair"), ("C", "3 lone pairs"), ("D", "0 lone pairs")],
        "A",
        "Count non-bonding electrons on oxygen in \\(H_2O\\).",
        "Oxygen has 6 valence electrons. Two are used in the two \\(O-H\\) bonds. The remaining 4 electrons form 2 lone pairs on the central oxygen atom.",
        "There are 2 lone pairs of electrons on the oxygen atom in water."
    ),
    (
        "How many single covalent bonds are present in a molecule of Methane (\\(CH_4\\))?",
        [("A", "4 single covalent bonds"), ("B", "2 double bonds"), ("C", "1 quadruple bond"), ("D", "3 single bonds")],
        "A",
        "Examine the structure of methane.",
        "The central carbon atom (2, 4) shares its 4 valence electrons with 4 separate hydrogen atoms, forming four single \\(C-H\\) covalent bonds.",
        "There are 4 single covalent bonds in methane."
    ),
    (
        "What is the total number of valence electrons participating in bonding in a Methane (\\(CH_4\\)) molecule?",
        [("A", "8 electrons (4 bonding pairs)"), ("B", "4 electrons"), ("C", "2 electrons"), ("D", "10 electrons")],
        "A",
        "Count electrons in the 4 \\(C-H\\) bonds of methane.",
        "Each \\(C-H\\) single bond contains 2 shared electrons. With 4 bonds, total bonding electrons = \\(4 \\times 2 = 8\\) electrons.",
        "A total of 8 valence electrons participate in bonding in \\(CH_4\\)."
    ),
    (
        "What is the geometric shape of a Methane (\\(CH_4\\)) molecule according to the spatial arrangement of its four \\(C-H\\) bonds?",
        [("A", "Tetrahedral"), ("B", "Linear"), ("C", "Planar square"), ("D", "Trigonal planar")],
        "A",
        "Analyze spatial arrangement of 4 bonding pairs around central carbon.",
        "To minimize electrostatic repulsion, the four \\(C-H\\) bonding pairs point toward the corners of a regular tetrahedron with bond angles of \\(109.5^\\circ\\).",
        "Methane has a tetrahedral geometric shape."
    ),
    (
        "What is the geometric shape of a Water (\\(H_2O\\)) molecule?",
        [("A", "Bent (V-shaped / angular)"), ("B", "Linear"), ("C", "Tetrahedral"), ("D", "Trigonal planar")],
        "A",
        "Analyze the effect of lone pairs on water geometry.",
        "Oxygen has 2 bond pairs and 2 lone pairs. Repulsion from the bulky lone pairs bends the \\(H-O-H\\) bond angle to approximately \\(104.5^\\circ\\), producing a bent/angular shape.",
        "Water has a bent (angular) molecular shape."
    ),
    (
        "What is the geometric shape of an Oxygen molecule (\\(O_2\\)) and Nitrogen molecule (\\(N_2\\))?",
        [("A", "Linear"), ("B", "Bent"), ("C", "Tetrahedral"), ("D", "Pyramidal")],
        "A",
        "Determine the geometry of diatomic molecules.",
        "Any molecule consisting of only two atoms must have its two nuclei lying on a straight line, resulting in a strictly linear geometry.",
        "Diatomic molecules are inherently linear."
    ),
    (
        "Which of the following molecules has a stable duplet for some atoms and a stable octet for another atom?",
        [("A", "Water (\\(H_2O\\))"), ("B", "Oxygen (\\(O_2\\))"), ("C", "Chlorine (\\(Cl_2\\))"), ("D", "Nitrogen (\\(N_2\\))")],
        "A",
        "Examine electron counts in \\(H_2O\\).",
        "In \\(H_2O\\), both Hydrogen atoms achieve a complete duplet (2 electrons like Helium), while the central Oxygen atom completes an octet (8 electrons like Neon).",
        "Water exhibits duplets for hydrogen and an octet for oxygen."
    ),
    (
        "How many total covalent bonds and lone pairs are present in a molecule of Ammonia (\\(NH_3\\))?",
        [("A", "3 single bonds and 1 lone pair on Nitrogen"), ("B", "2 single bonds and 2 lone pairs"), ("C", "3 double bonds and 0 lone pairs"), ("D", "1 triple bond and 1 lone pair")],
        "A",
        "Examine the Lewis structure of \\(NH_3\\).",
        "Nitrogen (2, 5) shares 3 electrons with three Hydrogen atoms, forming 3 single \\(N-H\\) bonds. The remaining 2 valence electrons form 1 lone pair on nitrogen.",
        "Ammonia has 3 single bonds and 1 lone pair on the nitrogen atom."
    ),
    (
        "In Carbon Dioxide (\\(CO_2\\)), what types of bonds are formed between the central Carbon atom and the two Oxygen atoms?",
        [("A", "Two double covalent bonds (\\(O=C=O\\))"), ("B", "Two single covalent bonds"), ("C", "One single and one triple bond"), ("D", "Two ionic bonds")],
        "A",
        "Write the structural formula of \\(CO_2\\).",
        "Carbon (2, 4) shares 2 electrons with the first oxygen and 2 electrons with the second oxygen, creating two double bonds: \\(O=C=O\\).",
        "Carbon dioxide contains two double covalent bonds."
    ),
    (
        "What is the total number of lone pairs in a molecule of Water (\\(H_2O\\)) compared to a molecule of Ammonia (\\(NH_3\\))?",
        [("A", "\\(H_2O\\) has 2 lone pairs; \\(NH_3\\) has 1 lone pair"), ("B", "\\(H_2O\\) has 1 lone pair; \\(NH_3\\) has 2 lone pairs"), ("C", "Both have 2 lone pairs"), ("D", "Both have zero lone pairs")],
        "A",
        "Compare non-bonding pairs on oxygen and nitrogen.",
        "Oxygen (Group 16) has 6 valence electrons and uses 2 in bonding, leaving 2 lone pairs. Nitrogen (Group 15) has 5 valence electrons and uses 3 in bonding, leaving 1 lone pair.",
        "Water has 2 lone pairs while ammonia has 1 lone pair."
    ),
    (
        "Which of the following diatomic gases contains the SHORTEST and STRONGEST chemical bond?",
        [("A", "Nitrogen (\\(N_2\\))"), ("B", "Oxygen (\\(O_2\\))"), ("C", "Chlorine (\\(Cl_2\\))"), ("D", "Hydrogen (\\(H_2\\))")],
        "A",
        "Compare bond orders and dissociation energies.",
        "Nitrogen has a triple covalent bond (\\(N \\equiv N\\)) with bond energy of \\(\\approx 945\\text{ kJ/mol}\\) and very short bond length (\\(1.10\\text{ Å}\\)), making it the strongest and shortest among these.",
        "The triple bond in \\(N_2\\) is the shortest and strongest."
    ),
    (
        "What is the total number of valence electrons present in a neutral Chlorine molecule (\\(Cl_2\\))?",
        [("A", "14 valence electrons (7 from each Chlorine atom)"), ("B", "7 valence electrons"), ("C", "8 valence electrons"), ("D", "16 valence electrons")],
        "A",
        "Sum valence electrons of two Chlorine atoms.",
        "Each Chlorine atom (Group 17) has 7 valence electrons. Total valence electrons in \\(Cl_2 = 7 + 7 = 14\\).",
        "There are 14 valence electrons in \\(Cl_2\\)."
    ),
    (
        "Which of the following compounds is the primary constituent of natural gas and biogas?",
        [("A", "Methane (\\(CH_4\\))"), ("B", "Carbon dioxide (\\(CO_2\\))"), ("C", "Water vapor (\\(H_2O\\))"), ("D", "Chlorine (\\(Cl_2\\))")],
        "A",
        "Recall everyday occurrence of methane.",
        "Methane (\\(CH_4\\)), a tetrahedral covalent hydrocarbon, makes up over 80-90% of natural gas and is the principal combustible component of biogas.",
        "Methane is the main component of natural gas."
    ),
    (
        "In a molecule of Hydrogen Chloride (\\(HCl\\)), how many covalent bonds are formed?",
        [("A", "1 single covalent bond"), ("B", "2 single bonds"), ("C", "1 double bond"), ("D", "No covalent bond, only ionic")],
        "A",
        "Examine the bonding in \\(HCl\\) gas.",
        "Hydrogen (1) shares 1 electron with Chlorine (2, 8, 7), forming a single polar covalent bond: \\(H-Cl\\).",
        "A single covalent bond connects hydrogen and chlorine in \\(HCl\\)."
    ),
    (
        "Why does a molecule of Methane (\\(CH_4\\)) have NO unshared lone pairs on its central Carbon atom?",
        [("A", "All 4 valence electrons of Carbon are shared with the 4 Hydrogen atoms"), ("B", "Carbon loses its lone pairs to the air"), ("C", "Hydrogen atoms absorb the lone pairs into their nuclei"), ("D", "Carbon only has 2 valence electrons")],
        "A",
        "Account for all 4 valence electrons of Carbon.",
        "Carbon has 4 valence electrons and forms 4 single bonds with 4 Hydrogen atoms. Every valence electron is part of a bonding pair, leaving zero lone pairs.",
        "All 4 valence electrons are utilized in bonding, leaving no lone pairs."
    ),
    (
        "Which of the following statements about an Oxygen molecule (\\(O_2\\)) is INCORRECT?",
        [("A", "It contains 3 shared pairs of electrons"), ("B", "It contains a double covalent bond"), ("C", "Each oxygen atom achieves a stable octet"), ("D", "It is a linear diatomic molecule")],
        "A",
        "Identify incorrect statement regarding \\(O_2\\).",
        "\\(O_2\\) contains 2 shared pairs of electrons (a double bond, \\(O=O\\)), NOT 3 shared pairs. Statement A is false.",
        "\\(O_2\\) has 2 shared pairs, not 3; statement A is incorrect."
    ),
    (
        "What is the total number of single covalent bonds in 2 molecules of Water (\\(H_2O\\))?",
        [("A", "4 single bonds"), ("B", "2 single bonds"), ("C", "6 single bonds"), ("D", "8 single bonds")],
        "A",
        "Count bonds per molecule.",
        "One water molecule has 2 single \\(O-H\\) bonds. Two water molecules have \\(2 \\times 2 = 4\\) single bonds.",
        "Two molecules of water contain 4 single bonds in total."
    ),
    (
        "How many electrons are shared in total in a mixture containing 1 molecule of \\(H_2\\), 1 molecule of \\(O_2\\), and 1 molecule of \\(N_2\\)?",
        [("A", "12 electrons (2 in \\(H_2\\) + 4 in \\(O_2\\) + 6 in \\(N_2\\))"), ("B", "6 electrons"), ("C", "8 electrons"), ("D", "16 electrons")],
        "A",
        "Sum shared electrons across the three molecules.",
        "\\(H_2\\) has a single bond (2 electrons). \\(O_2\\) has a double bond (4 electrons). \\(N_2\\) has a triple bond (6 electrons). Total = \\(2 + 4 + 6 = 12\\) shared electrons.",
        "A total of 12 electrons are shared across the three molecules."
    ),
    (
        "Which of the following gases is essential for respiration in aerobic living organisms and possesses a double covalent bond?",
        [("A", "Oxygen (\\(O_2\\))"), ("B", "Nitrogen (\\(N_2\\))"), ("C", "Carbon dioxide (\\(CO_2\\))"), ("D", "Hydrogen (\\(H_2\\))")],
        "A",
        "Identify respiratory gas and its bonding.",
        "Oxygen gas (\\(O_2\\)) is utilized in cellular respiration to oxidize glucose, and its two atoms are linked by a double covalent bond.",
        "Oxygen gas is required for respiration and contains a double bond."
    ),
    (
        "In the formation of \\(Cl_2\\), what is the state of each chlorine atom before and after bond formation?",
        [("A", "Before: Unstable with 7 valence electrons; After: Stable with 8 valence electrons (octet)"), ("B", "Before: Stable octet; After: Unstable"), ("C", "Before: Duplet; After: Octet"), ("D", "Before: Positive cation; After: Neutral molecule")],
        "A",
        "Analyze electron stabilization during \\(Cl_2\\) formation.",
        "Isolated chlorine atoms have incomplete outer shells (2, 8, 7). By sharing 1 pair of electrons, both atoms attain the stable octet of Argon (2, 8, 8).",
        "Chlorine atoms transition from 7 valence electrons to a stable octet of 8."
    ),
    (
        "Which of the following molecules has the HIGHEST percentage of hydrogen by mass?",
        [("A", "Methane (\\(CH_4\\), \\(\\approx 25\\%\\))"), ("B", "Water (\\(H_2O\\), \\(\\approx 11.1\\%\\))"), ("C", "Hydrogen chloride (\\(HCl\\), \\(\\approx 2.7\\%\\))"), ("D", "Hydrogen sulfide (\\(H_2S\\), \\(\\approx 5.9\\%\\))")],
        "A",
        "Calculate mass percentage of Hydrogen in \\(CH_4\\) vs \\(H_2O\\).",
        "In \\(CH_4\\) (molar mass 16), Hydrogen mass = 4, so \\(\\%H = (4/16) \\times 100 = 25\\%\\). In \\(H_2O\\) (molar mass 18), \\(\\%H = (2/18) \\times 100 = 11.1\\%\\).",
        "Methane has the highest mass percentage of hydrogen (25%)."
    ),
    (
        "Why does Chlorine (\\(Cl_2\\)) exist as a gas at room temperature, while Sodium Chloride (\\(NaCl\\)) is a high-melting crystalline solid?",
        [("A", "\\(Cl_2\\) consists of neutral non-polar molecules held by weak van der Waals forces, whereas \\(NaCl\\) is a giant lattice of strong ionic bonds"), ("B", "\\(Cl_2\\) is lighter than air"), ("C", "\\(NaCl\\) contains covalent bonds while \\(Cl_2\\) is ionic"), ("D", "Chlorine atoms repel each other at room temperature")],
        "A",
        "Compare intermolecular forces in covalent molecular \\(Cl_2\\) vs ionic lattice in \\(NaCl\\).",
        "Breaking the weak dispersion forces between \\(Cl_2\\) molecules requires very little thermal energy (boiling point \\(-34^\\circ\\text{C}\\)), while breaking the ionic lattice of \\(NaCl\\) requires heating to \\(801^\\circ\\text{C}\\).",
        "Weak van der Waals forces in \\(Cl_2\\) contrast with strong ionic bonds in \\(NaCl\\)."
    ),
    (
        "What is the total number of atoms present in 5 molecules of Methane (\\(CH_4\\))?",
        [("A", "25 atoms (5 Carbon and 20 Hydrogen)"), ("B", "20 atoms"), ("C", "5 atoms"), ("D", "30 atoms")],
        "A",
        "Count atoms per molecule of methane.",
        "Each molecule of \\(CH_4\\) has 1 Carbon + 4 Hydrogens = 5 atoms. For 5 molecules, total atoms = \\(5 \\times 5 = 25\\).",
        "There are 25 atoms in 5 molecules of methane."
    ),
    (
        "Which of the following compounds contains BOTH covalent bonds and polar characteristics due to an angular molecular shape?",
        [("A", "Water (\\(H_2O\\))"), ("B", "Hydrogen (\\(H_2\\))"), ("C", "Methane (\\(CH_4\\))"), ("D", "Nitrogen (\\(N_2\\))")],
        "A",
        "Analyze molecular polarity resulting from geometry.",
        "Water has two polar \\(O-H\\) bonds arranged at an angle of \\(104.5^\\circ\\). The individual bond dipoles do not cancel, giving the water molecule a net permanent dipole moment.",
        "Water is a polar covalent molecule with an angular shape."
    ),
    (
        "How many electrons are shared between Carbon and each Hydrogen atom in a molecule of Methane?",
        [("A", "2 electrons (1 pair) per \\(C-H\\) bond"), ("B", "4 electrons per \\(C-H\\) bond"), ("C", "1 electron per \\(C-H\\) bond"), ("D", "8 electrons per \\(C-H\\) bond")],
        "A",
        "Examine the nature of the \\(C-H\\) single bond.",
        "Each \\(C-H\\) bond is a single covalent bond formed by the sharing of 1 electron from Carbon and 1 electron from Hydrogen (total 2 electrons).",
        "Two electrons (1 pair) are shared in each \\(C-H\\) bond."
    ),
]

raw_13_5_2_found = [
    (
        "Calculate the total number of lone pairs of electrons in a mixture containing 2 molecules of \\(H_2O\\), 1 molecule of \\(CO_2\\), and 1 molecule of \\(N_2\\).",
        [("A", "10 lone pairs"), ("B", "8 lone pairs"), ("C", "6 lone pairs"), ("D", "12 lone pairs")],
        "A",
        "Count lone pairs in each molecule: Each \\(H_2O\\) has 2 lone pairs on \\(O\\) (total \\(2 \\times 2 = 4\\)); \\(CO_2\\) has 2 lone pairs on each \\(O\\) (total \\(2 \\times 2 = 4\\)); \\(N_2\\) has 1 lone pair on each \\(N\\) (total \\(1 \\times 2 = 2\\)).",
        "Sum = \\(4 (\\text{from } 2H_2O) + 4 (\\text{from } CO_2) + 2 (\\text{from } N_2) = 10\\) lone pairs.",
        "The total number of lone pairs is 10."
    ),
    (
        "Both Methane (\\(CH_4\\)) and Carbon tetrachloride (\\(CCl_4\\)) have tetrahedral shapes. Although the \\(C-Cl\\) bond is highly polar while the \\(C-H\\) bond is nearly non-polar, \\(CCl_4\\) as a whole molecule has a net dipole moment of ZERO. Why?",
        [("A", "The four polar \\(C-Cl\\) bond dipoles are symmetrically oriented in tetrahedral geometry and vectorially cancel out completely"), ("B", "Chlorine atoms lose their charges upon bonding"), ("C", "\\(CCl_4\\) is an ionic compound in disguise"), ("D", "The carbon atom expands to absorb the dipole moment")],
        "A",
        "Apply vector addition of bond dipole moments in symmetrical tetrahedral geometries.",
        "In a regular tetrahedral molecule \\(CX_4\\), the four identical bond dipoles point toward the vertices of a tetrahedron. Their vector sum is identically zero: \\(\\sum \\vec{\\mu} = 0\\).",
        "Symmetrical tetrahedral arrangement causes complete vector cancellation of bond dipoles."
    ),
    (
        "A vessel contains 16 g of Oxygen gas (\\(O_2\\)) and 14 g of Nitrogen gas (\\(N_2\\)). What is the ratio of total covalent bonds present in the oxygen sample to that in the nitrogen sample? (Molar mass: \\(O_2 = 32\\text{ g/mol}\\), \\(N_2 = 28\\text{ g/mol}\\))",
        [("A", "2 : 3"), ("B", "1 : 1"), ("C", "1 : 2"), ("D", "4 : 3")],
        "A",
        "Calculate moles and bond counts for each gas.",
        "Moles of \\(O_2 = 16 / 32 = 0.5\\text{ mol}\\). Each \\(O_2\\) has 2 bonds, so total bonds = \\(0.5 \\times 2 = 1.0\\text{ mol of bonds}\\). Moles of \\(N_2 = 14 / 28 = 0.5\\text{ mol}\\). Each \\(N_2\\) has 3 bonds, so total bonds = \\(0.5 \\times 3 = 1.5\\text{ mol of bonds}\\). Ratio = \\(1.0 : 1.5 = 2 : 3\\).",
        "The ratio of covalent bonds is 2 : 3."
    ),
    (
        "Why is the boiling point of Water (\\(H_2O\\), \\(100^\\circ\\text{C}\\)) dramatically higher than that of Methane (\\(CH_4\\), \\(-161^\\circ\\text{C}\\)), even though their molecular masses are very close (18 vs 16 g/mol)?",
        [("A", "Water molecules form extensive intermolecular hydrogen bonds, requiring large thermal energy to separate, whereas methane has only weak dispersion forces"), ("B", "Water contains ionic bonds between \\(H^+\\) and \\(OH^-\\)"), ("C", "Methane decomposes at \\(-161^\\circ\\text{C}\\)"), ("D", "Carbon is heavier than oxygen")],
        "A",
        "Compare intermolecular forces in molecules of similar molecular weight.",
        "Water has two polar \\(O-H\\) bonds and two lone pairs, allowing each molecule to form up to four strong intermolecular hydrogen bonds. Methane is non-polar and held only by weak London dispersion forces.",
        "Extensive intermolecular hydrogen bonding accounts for the high boiling point of water."
    ),
    (
        "In the incomplete combustion of methane (\\(CH_4\\)) in limited air, poisonous Carbon Monoxide (\\(CO\\)) is produced instead of \\(CO_2\\). What is the nature of the bond in \\(CO\\)?",
        [("A", "A triple bond consisting of two regular covalent bonds and one coordinate covalent bond from oxygen to carbon"), ("B", "A single covalent bond"), ("C", "A pure ionic bond \\(C^{2+}O^{2-}\\)"), ("D", "A quadruple bond")],
        "A",
        "Analyze the bonding in carbon monoxide.",
        "In \\(CO\\), carbon shares 2 electrons with oxygen and oxygen shares 2 electrons with carbon. To complete carbon's octet, oxygen also donates a lone pair into carbon's vacant orbital, forming a triple bond (represented as \\(C \\equiv O\\) or \\(C \\leftarrow O\\)).",
        "\\(CO\\) features a triple bond including a coordinate covalent linkage."
    ),
    (
        "How many electrons are shared, and how many are non-bonding, in one molecule of hydrogen peroxide (\\(H_2O_2\\), structure \\(H-O-O-H\\))?",
        [("A", "6 electrons shared (3 single bonds) and 8 non-bonding electrons (4 lone pairs)"), ("B", "4 electrons shared and 10 non-bonding electrons"), ("C", "8 electrons shared and 4 non-bonding electrons"), ("D", "2 electrons shared and 12 non-bonding electrons")],
        "A",
        "Examine the Lewis structure of \\(H-O-O-H\\).",
        "There are two \\(O-H\\) single bonds and one \\(O-O\\) single bond, totaling 3 single bonds = 6 shared electrons. Each oxygen atom retains 2 lone pairs (total 4 lone pairs = 8 non-bonding electrons).",
        "There are 6 shared electrons and 8 non-bonding electrons in \\(H_2O_2\\)."
    ),
    (
        "A flask contains 0.1 mole of methane (\\(CH_4\\)) gas. What is the total number of covalent \\(C-H\\) bonds present in this sample? (\\(N_A = 6.022 \\times 10^{23}\\))",
        [("A", "\\(2.409 \\times 10^{23}\\) bonds"), ("B", "\\(6.022 \\times 10^{22}\\) bonds"), ("C", "\\(1.204 \\times 10^{23}\\) bonds"), ("D", "\\(4.818 \\times 10^{23}\\) bonds")],
        "A",
        "Calculate bonds using Avogadro's constant.",
        "Number of \\(CH_4\\) molecules = \\(0.1 \\times 6.022 \\times 10^{23} = 6.022 \\times 10^{22}\\). Since each molecule contains 4 \\(C-H\\) bonds, total bonds = \\(4 \\times 6.022 \\times 10^{22} = 2.409 \\times 10^{23}\\).",
        "There are \\(2.409 \\times 10^{23}\\) covalent bonds in the sample."
    ),
    (
        "Which of the following molecules has bond angles closest to \\(180^\\circ\\) (strictly linear)?",
        [("A", "Carbon dioxide (\\(CO_2\\))"), ("B", "Water (\\(H_2O\\))"), ("C", "Methane (\\(CH_4\\))"), ("D", "Ammonia (\\(NH_3\\))")],
        "A",
        "Examine bond angles across molecular geometries.",
        "In \\(CO_2\\) (\\(O=C=O\\)), the central carbon has 2 double bond groups and zero lone pairs. Repulsion between the two electron clouds forces them to opposite sides, producing a bond angle of exactly \\(180^\\circ\\). \\(H_2O\\) is \\(104.5^\\circ\\), \\(CH_4\\) is \\(109.5^\\circ\\), \\(NH_3\\) is \\(107^\\circ\\).",
        "\\(CO_2\\) has a bond angle of \\(180^\\circ\\)."
    ),
    (
        "When chlorine gas (\\(Cl_2\\)) is irradiated with ultraviolet (UV) light, the single covalent bond breaks symmetrically. What reactive species are produced?",
        [("A", "Two neutral Chlorine free radicals (\\(2Cl^\\cdot\\)) via homolytic fission"), ("B", "One \\(Cl^+\\) cation and one \\(Cl^-\\) anion via heterolytic fission"), ("C", "Chloride ions and protons"), ("D", "Liquid chlorine droplets")],
        "A",
        "Understand homolytic cleavage of non-polar covalent bonds.",
        "Because both atoms have identical electronegativity, UV photon absorption causes homolytic fission where each chlorine atom takes back its 1 shared electron, producing two neutral, highly reactive chlorine free radicals (\\(Cl^\\cdot\\)).",
        "Homolytic cleavage yields two neutral Chlorine free radicals (\\(2Cl^\\cdot\\))."
    ),
    (
        "Which of the following correctly lists the compounds in order of INCREASING number of total valence electrons in their Lewis structures?",
        [("A", "\\(H_2 (2) < CH_4 (8) < H_2O (8) < Cl_2 (14)\\)"), ("B", "\\(H_2 < Cl_2 < CH_4 < H_2O\\)"), ("C", "\\(Cl_2 < H_2O < CH_4 < H_2\\)"), ("D", "\\(CH_4 < H_2 < H_2O < Cl_2\\)")],
        "A",
        "Count valence electrons for each molecule.",
        "\\(H_2\\): \\(1+1 = 2\\). \\(CH_4\\): \\(4 + 4(1) = 8\\). \\(H_2O\\): \\(6 + 2(1) = 8\\). \\(Cl_2\\): \\(7+7 = 14\\).",
        "The correct order is \\(H_2 (2) < CH_4 (8) = H_2O (8) < Cl_2 (14)\\)."
    ),
]

for idx, item in enumerate(raw_13_5_2_exam):
    questions.append(make_q(t13_5_2_code, t13_5_2_sub, 1098 + idx, item[0], item[1], item[2], item[3], item[4], item[5], "exam", "easy" if idx < 10 else ("medium" if idx < 25 else "hard"), "understand" if idx < 12 else ("apply" if idx < 24 else "analyze")))

for idx, item in enumerate(raw_13_5_2_found):
    questions.append(make_q(t13_5_2_code, t13_5_2_sub, 1129 + idx, item[0], item[1], item[2], item[3], item[4], item[5], "foundation", "hard", "analyze" if idx < 5 else "evaluate"))

print(f"Total questions generated: {len(questions)}")
out_path = "scripts/mh8_sci_ch13_bonds_164.json"
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(questions, f, indent=2, ensure_ascii=False)
print(f"Saved to {out_path}")
