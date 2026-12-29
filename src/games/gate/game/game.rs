//! Low Tide: run along the beach, jump the rocks, pick up shells. One button.
//!
//! It runs on nothing: no operating system, no multiply, 32 KB of memory. The screen is 128 by
//! 96 bytes of memory, each the number of a colour. The program asks about the button once a
//! frame, right after it finishes drawing.
#![no_std]
#![no_main]

use core::ptr::{addr_of_mut, read_volatile, write_volatile};

const SCREEN: *mut u8 = 0x8000_4000 as *mut u8;
const BUTTON: *const u32 = 0x4000_0000 as *const u32;
const W: i32 = 128;
const H: i32 = 96;
/// Where feet stand.
const GROUND: i32 = 80;
/// Heights are kept in 16ths of a pixel.
const FINE: i32 = 4;

core::arch::global_asm!(
    ".section .text.start",
    ".globl _start",
    "_start: li sp, 0x80008000",
    "call main",
    "1: j 1b"
);

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    loop {}
}

// Colours, in the order the page knows them.
const SKY: u8 = 0;
const SKY_LOW: u8 = 1;
const SUN: u8 = 2;
const CLOUD: u8 = 3;
const SEA: u8 = 4;
const SHALLOW: u8 = 5;
const SAND: u8 = 6;
const WET: u8 = 7;
const MESA: u8 = 8;
const MESA_LIT: u8 = 9;
const SUIT: u8 = 10;
const DARK: u8 = 11;
const ORANGE: u8 = 12;
const ROCK: u8 = 13;
const SHADE: u8 = 14;
const LEAF: u8 = 15;

/// Letters to colours. A dot is see-through.
fn ink(letter: u8) -> u8 {
    match letter {
        b'w' => SUIT,
        b's' => SHADE,
        b'v' => DARK,
        b'o' => ORANGE,
        b'r' => ROCK,
        b'g' => LEAF,
        b'm' => MESA,
        b'l' => MESA_LIT,
        b'y' => SUN,
        b'c' => CLOUD,
        _ => 255,
    }
}

const BODY: [&[u8; 12]; 11] = [
    b"....wwwww...",
    b"...wwwwwww..",
    b"..wwwvvvvv..",
    b"..wwvvcvvv..",
    b"..wwvvvvvv..",
    b"...wwvvvv...",
    b".oowwwwww...",
    b"ooowwwwwww..",
    b"ooosww.oww..",
    b"ooowwwwww...",
    b".o.wwwwww...",
];
const LEGS: [[&[u8; 12]; 4]; 3] = [
    [b"...www.www..", b"..ww....ww..", b".www....www.", b"............"],
    [b"....wwww....", b"....wwww....", b"....swww....", b".....www...."],
    [b"...www.www..", b"...ww..wwww.", b"..ww........", b"............"],
];
const ROCK_ART: [&[u8; 12]; 8] = [
    b"....rrrr....",
    b"...rrccrr...",
    b"..rrccrrrr..",
    b"..rrrrrrrr..",
    b".rrrrrrrrss.",
    b".rrrrrrrsss.",
    b"rrrrrrrsssss",
    b"rrrrrsssssss",
];
const CACTUS: [&[u8; 12]; 14] = [
    b".....gg.....",
    b"....gggg....",
    b"....gggg.g..",
    b".g..gggg.gg.",
    b"gg..gggg.gg.",
    b"gg..gggg.gg.",
    b"gg..ggggggg.",
    b"ggggggggg...",
    b".ggggggg....",
    b"....gggg....",
    b"....gggg....",
    b"....gggg....",
    b"....gggg....",
    b"....gggg....",
];
const SHELL: [&[u8; 8]; 6] = [
    b"..oyyo..", b".oyoyoo.", b"oyoyoyoo", b"oyoyoyoo", b".oooooo.", b"...oo...",
];
const CLOUD_ART: [&[u8; 20]; 5] = [
    b"......cccc..........",
    b"....cccccccc.cccc...",
    b"..cccccccccccccccc..",
    b".cccccccccccccccccc.",
    b"cccccccccccccccccccc",
];
const DIGITS: [u16; 10] = [
    0b111_101_101_101_111, 0b010_110_010_010_111, 0b111_001_111_100_111, 0b111_001_111_001_111,
    0b101_101_111_001_001, 0b111_100_111_001_111, 0b111_100_111_101_111, 0b111_001_001_010_010,
    0b111_101_111_101_111, 0b111_101_111_001_111,
];
/// The far cliffs, one height for each four pixels.
const CLIFFS: [u8; 32] = [
    0, 0, 3, 5, 9, 12, 12, 12, 11, 7, 4, 2, 0, 0, 0, 0, 2, 4, 6, 6, 6, 3, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];

fn dot(x: i32, y: i32, colour: u8) {
    if (x as u32) < W as u32 && (y as u32) < H as u32 {
        unsafe { write_volatile(SCREEN.offset(((y << 7) + x) as isize), colour) }
    }
}
/// Fills whole rows, four pixels at a time.
fn rows(from: i32, to: i32, colour: u8) {
    let four = u32::from_ne_bytes([colour; 4]);
    let mut at = (SCREEN as u32 + ((from as u32) << 7)) as *mut u32;
    let end = (SCREEN as u32 + ((to as u32) << 7)) as *mut u32;
    while at < end {
        unsafe {
            write_volatile(at, four);
            write_volatile(at.add(1), four);
            write_volatile(at.add(2), four);
            write_volatile(at.add(3), four);
            at = at.add(4);
        }
    }
}
fn picture<const N: usize>(art: &[&[u8; N]], left: i32, top: i32) {
    let mut y = top;
    for row in art {
        let mut x = left;
        for &letter in row.iter() {
            if letter != b'.' {
                dot(x, y, ink(letter));
            }
            x += 1;
        }
        y += 1;
    }
}

struct Game {
    frame: u32,
    /// Height of the feet above the sand, and how fast it changes.
    height: i32,
    speed: i32,
    /// Things on the beach: how far away, and what. The third is a shell.
    things: [(i32, u8); 2],
    shell: (i32, i32),
    score: [u8; 3],
    /// Frames since the last press.
    idle: u32,
    was_down: bool,
    /// Frames left of lying in the sand.
    down_for: i32,
    dice: u32,
}

static mut GAME: Game = Game {
    frame: 0,
    height: 0,
    speed: 0,
    things: [(150, 0), (230, 1)],
    shell: (110, 26),
    score: [0; 3],
    idle: PLAYS_ITSELF,
    was_down: false,
    down_for: 0,
    dice: 0x1234_5678,
};

const RUNNER_X: i32 = 26;
/// With nobody at the button for a minute, the game plays itself. It also starts that way.
const PLAYS_ITSELF: u32 = 3600;

impl Game {
    fn roll(&mut self, mask: u32) -> i32 {
        self.dice ^= self.dice << 13;
        self.dice ^= self.dice >> 17;
        self.dice ^= self.dice << 5;
        (self.dice & mask) as i32
    }

    fn update(&mut self, down: bool) {
        self.frame += 1;
        let pressed = down && !self.was_down;
        self.was_down = down;
        self.idle = if down { 0 } else { self.idle + 1 };
        let alone = self.idle >= PLAYS_ITSELF;

        if self.down_for > 0 {
            self.down_for -= 1;
            if self.down_for == 0 {
                self.things = [(150, 0), (230, 1)];
                self.score = [0; 3];
            }
            return;
        }

        // Jump, and fall slower while the button is held.
        let near = self.things.iter().any(|t| t.0 > RUNNER_X && t.0 < RUNNER_X + 21);
        if self.height == 0 && (pressed || alone && near) {
            self.speed = 44;
        }
        self.height += self.speed;
        self.speed -= if (down || alone) && self.speed > 0 { 2 } else { 3 };
        if self.height <= 0 {
            self.height = 0;
            self.speed = 0;
        }

        // The beach slides past.
        let step = if self.frame & 1 == 0 { 2 } else { 1 };
        for i in 0..2 {
            self.things[i].0 -= step;
            if self.things[i].0 < -14 {
                let other = self.things[1 - i].0;
                let gap = 62 + self.roll(63);
                self.things[i] = (if other + gap > 132 { other + gap } else { 132 }, self.dice as u8 >> 7);
            }
        }
        self.shell.0 -= step;
        let feet = self.height >> FINE;
        let near = (self.shell.0 - RUNNER_X - 2) as u32 + 7 < 17 || self.shell.0 - RUNNER_X > -7 && self.shell.0 - RUNNER_X < 11;
        if near && feet + 15 > self.shell.1 && feet < self.shell.1 + 6 {
            self.shell.0 = -20;
            self.count();
        }
        if self.shell.0 < -8 {
            self.shell = (134 + self.roll(63), 8 + self.roll(31));
        }

        // Did a rock win?
        for (x, kind) in self.things {
            let tall = if kind == 0 { 7 } else { 13 };
            if x - RUNNER_X > -8 && x - RUNNER_X < 8 && feet < tall - 2 {
                self.down_for = 70;
                self.height = 0;
                self.speed = 0;
            }
        }
    }

    fn count(&mut self) {
        for digit in self.score.iter_mut().rev() {
            *digit += 1;
            if *digit < 10 {
                return;
            }
            *digit = 0;
        }
    }

    fn draw(&self) {
        let f = self.frame as i32;
        rows(0, 30, SKY);
        rows(30, 46, SKY_LOW);
        rows(46, 58, SEA);
        rows(58, 61, SHALLOW);
        rows(61, 66, WET);
        rows(66, H, SAND);

        // The sun, as rows of a circle.
        const HALF: [i32; 7] = [9, 9, 8, 8, 7, 5, 3];
        for (i, half) in HALF.iter().enumerate() {
            for x in 98 - half..98 + half {
                dot(x, 18 + i as i32, SUN);
                dot(x, 17 - i as i32, SUN);
            }
        }
        picture(&CLOUD_ART, 127 - ((f >> 3) & 255), 8);
        picture(&CLOUD_ART, 127 - (((f >> 3) + 120) & 255), 20);

        // Cliffs across the water slide slowly, waves a little faster.
        for x in 0..W {
            let far = x + (f >> 2);
            let high = CLIFFS[((far >> 2) & 31) as usize] as i32;
            for y in 46 - high..46 {
                dot(x, y, if y == 46 - high { MESA_LIT } else { MESA });
            }
        }
        for row in 0..3 {
            let mut x = (row << 4) - ((f >> 1) & 31);
            while x < W {
                for i in 0..6 {
                    dot(x + i, 49 + (row << 2) - row, SHALLOW);
                }
                x += 32;
            }
        }
        // The edge of the water comes and goes.
        for x in 0..W {
            let wave = ((x + f) >> 3) & 7;
            dot(x, 60 + if wave < 4 { wave >> 1 } else { (7 - wave) >> 1 }, CLOUD);
        }
        // Marks in the sand, so that running looks like running.
        for (i, y) in [70, 86, 91].into_iter().enumerate() {
            let x = 127 - ((f + (f >> 1) + (i as i32 * 50)) & 127);
            for k in 0..5 {
                dot(x + k, y, WET);
            }
        }

        let feet = self.height >> FINE;
        for x in 0..12 {
            dot(RUNNER_X + x, GROUND + 1, SHADE);
        }
        for (x, kind) in self.things {
            if kind == 0 {
                picture(&ROCK_ART, x, GROUND - 6);
            } else {
                picture(&CACTUS, x, GROUND - 12);
            }
        }
        picture(&SHELL, self.shell.0, GROUND - self.shell.1 - 5);

        if self.down_for > 0 {
            // Flat on the back, feet in the air.
            picture(&LEGS[1], RUNNER_X, GROUND - 13);
            picture(&BODY, RUNNER_X - 2, GROUND - 9);
        } else {
            let stride = if feet > 0 { 0 } else { ((f >> 2) & 3) as usize };
            picture(&BODY, RUNNER_X, GROUND - feet - 14);
            picture(&LEGS[[0, 1, 2, 1][stride]], RUNNER_X, GROUND - feet - 3);
        }

        for (i, &digit) in self.score.iter().enumerate() {
            let shape = DIGITS[digit as usize];
            for k in 0..15 {
                if shape >> (14 - k) & 1 == 1 {
                    let (mut column, mut row) = (k, 0);
                    while column >= 3 {
                        column -= 3;
                        row += 1;
                    }
                    let x = 4 + ((i as i32) << 3) + (column << 1);
                    let y = 4 + (row << 1);
                    dot(x, y, DARK);
                    dot(x + 1, y, DARK);
                    dot(x, y + 1, DARK);
                    dot(x + 1, y + 1, DARK);
                }
            }
        }
    }
}

#[no_mangle]
extern "C" fn main() -> ! {
    let game = unsafe { &mut *addr_of_mut!(GAME) };
    loop {
        game.draw();
        let down = unsafe { read_volatile(BUTTON) } & 1 == 1;
        game.update(down);
    }
}
