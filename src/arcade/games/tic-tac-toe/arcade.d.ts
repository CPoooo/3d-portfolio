/** Goes up when a host would have to change its own code. */
export declare const contract = 1;
export declare const meta: {
    readonly id: "tic-tac-toe";
    readonly title: "Tic-tac-toe";
    readonly controls: "Tap a square, or use the arrow keys and Enter";
};
export type ArcadeHost = {
    /** Whether sound is on when the game opens. */
    sound: boolean;
    /** Leave out motion that isn't needed. */
    reducedMotion: boolean;
    /** Goes in front of every localStorage key. */
    storagePrefix: string;
    /** Makes every random choice repeatable, for tests. */
    seed?: number;
    /** For games with their own way out. This one leaves closing to the host. */
    exit(): void;
};
export type ArcadeHandle = {
    /** Stops thinking, motion and sound. Unpausing carries on from the same move. */
    setPaused(paused: boolean): void;
    setSound(on: boolean): void;
    /** Removes everything the game added. The element can be mounted again afterwards. */
    destroy(): void;
};
export declare function mount(el: HTMLElement, host: ArcadeHost): ArcadeHandle;
