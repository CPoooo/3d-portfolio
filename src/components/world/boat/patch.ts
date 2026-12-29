/** The raised sea around the boat: rings of points that get wider apart with distance, so it is fine where you look. Whatever lies on the water has to fade its height the same way. */
export const PATCH = { radius: 68, rings: 44, around: 72, /** The swell fades to the flat sea between here and the rim. */ fadeFrom: 44, /** How much of it is drawn while nobody sails. */ moored: 5 } as const
