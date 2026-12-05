const equipment = [
    ['ultrasound-systems', /ultrasound|sonograph|doppler/i],
    ['ct-scanners', /\bct\b|ct[- ]scan|tomograph/i],
    ['x-ray-machines', /x[- ]?ray|radiograph|fluoroscop/i],
    ['mri-machines', /\bmri\b|magnetic resonance/i],
    ['mammography', /mammo/i],
    ['dialysis-machines', /dialy/i],
    ['ventilators', /ventilat|bipap|cpap|respirat|oxygen/i],
    ['vital-sign-monitors', /monitor|vital|ecg|ekg|pulse|spo2/i],
    ['analyzers', /analy[sz]er|laborator|haemat|hemat|biochem/i],
];

export function equipmentArt(category, name) {
    const match = equipment.find(([, pattern]) => pattern.test(`${category ?? ''} ${name ?? ''}`));
    return `/images/equipment/${match?.[0] ?? 'other-medical-equipment'}.svg`;
}
