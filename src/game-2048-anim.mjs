// Animated game: entry point, board rules, and rendering.
export const game2048Anim = `use macroquad::prelude::*;

mod board;
mod drawing;
use board::{has_moves, slide, spawn_animated, starting_board, Motion};
use drawing::{draw_tile, tile_color, tile_position};

// Arrow keys or WASD: slide. U: undo. R: new game. Click the canvas for keyboard focus.
// Sliding and popping are separate phases, each 0.1 seconds by default.
enum Animation {
    Idle,
    Sliding,
    Popping,
}

#[macroquad::main("2048 anim")]
async fn main() {
    let font = {
        let mut loaded = load_ttf_font("clear-sans.bold.ttf")
            .await
            .expect("Clear Sans Bold could not be loaded");
        loaded.set_filter(FilterMode::Linear);
        loaded
    };
    set_default_font(font);
    let mut seed = 7_u32;
    let mut board = starting_board(&mut seed);
    let mut score = 0_u32;
    let mut moves = 0_u32;
    let mut previous_board = [0_u32; 16];
    let mut previous_score = 0_u32;
    let mut previous_seed = 0_u32;
    let mut can_undo = false;
    let mut background = Color::from_rgba(250, 248, 239, 255);
    let mut board_color = Color::from_rgba(184, 173, 162, 255);
    let mut animation = Animation::Idle;
    let mut elapsed = 0.0_f32;
    let mut motions: Vec<Motion> = Vec::new();
    let mut merged = [false; 16];
    let mut new_tile: Option<usize> = None;
    let mut slide_duration = 0.1_f32;
    let mut pop_duration = 0.1_f32;
    let camera = Camera2D {
        target: vec2(300.0, 370.0),
        zoom: vec2(2.0 / 600.0, 2.0 / 740.0),
        ..Default::default()
    };

    loop {
        if is_key_pressed(KeyCode::R) {
            board = starting_board(&mut seed);
            score = 0;
            moves = 0;
            can_undo = false;
            animation = Animation::Idle;
            motions.clear();
            new_tile = None;
        }
        if is_key_pressed(KeyCode::U) && can_undo {
            board = previous_board;
            score = previous_score;
            seed = previous_seed;
            moves = moves.saturating_sub(1);
            can_undo = false;
            animation = Animation::Idle;
            motions.clear();
            new_tile = None;
        }
        let direction = if is_key_pressed(KeyCode::Left) || is_key_pressed(KeyCode::A) {
            Some(0)
        } else if is_key_pressed(KeyCode::Right) || is_key_pressed(KeyCode::D) {
            Some(1)
        } else if is_key_pressed(KeyCode::Up) || is_key_pressed(KeyCode::W) {
            Some(2)
        } else if is_key_pressed(KeyCode::Down) || is_key_pressed(KeyCode::S) {
            Some(3)
        } else {
            None
        };
        if let Some(direction) = direction {
            // Finish the previous move before accepting another, even during a slide.
            if matches!(animation, Animation::Sliding) {
                let _ = spawn_animated(&mut board, &mut seed);
            }
            animation = Animation::Idle;
            motions.clear();
            let (next, gained, plan, merge_mask) = slide(&board, direction);
            if next != board {
                previous_board = board;
                previous_score = score;
                previous_seed = seed;
                can_undo = true;
                board = next;
                score = score.saturating_add(gained);
                moves = moves.saturating_add(1);
                motions = plan;
                merged = merge_mask;
                new_tile = None;
                animation = Animation::Sliding;
                elapsed = 0.0;
            }
        }
        elapsed += get_frame_time().min(0.05);
        if matches!(animation, Animation::Sliding) && elapsed >= slide_duration.max(0.01) {
            new_tile = spawn_animated(&mut board, &mut seed);
            animation = Animation::Popping;
            elapsed = 0.0;
        }
        if matches!(animation, Animation::Popping) && elapsed >= pop_duration.max(0.01) {
            animation = Animation::Idle;
            motions.clear();
            new_tile = None;
        }

        clear_background(background);
        set_camera(&camera);
        let ink = Color::from_rgba(119, 110, 101, 255);
        draw_text("2048", 42.0, 85.0, 64.0, ink);
        draw_text(&format!("Score: {}", score), 320.0, 65.0, 27.0, ink);
        draw_text(&format!("Moves: {}", moves), 320.0, 95.0, 21.0, ink);
        let message = if !has_moves(&board) {
            "No moves left! R: new game / U: undo"
        } else if board.iter().any(|&v| v >= 2048) {
            "2048! Keep going, or press R for a new game."
        } else {
            "Join matching tiles to reach 2048."
        };
        draw_text(message, 42.0, 135.0, 20.0, ink);
        draw_rectangle(30.0, 158.0, 540.0, 540.0, board_color);
        for index in 0..16 {
            let (x, y) = tile_position(index);
            draw_rectangle(x, y, 120.0, 120.0, tile_color(0));
        }
        if matches!(animation, Animation::Sliding) {
            let t = (elapsed / slide_duration.max(0.01)).clamp(0.0, 1.0);
            let t = t * t * (3.0 - 2.0 * t);
            for motion in &motions {
                let (x1, y1) = tile_position(motion.from);
                let (x2, y2) = tile_position(motion.to);
                draw_tile(motion.value, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 1.0);
            }
        } else {
            let t = (elapsed / pop_duration.max(0.01)).clamp(0.0, 1.0);
            for index in 0..16 {
                if board[index] == 0 {
                    continue;
                }
                let scale = if matches!(animation, Animation::Popping) {
                    if new_tile == Some(index) {
                        0.2 + 0.8 * t
                    } else if merged[index] {
                        1.0 + 0.14 * (t * std::f32::consts::PI).sin()
                    } else {
                        1.0
                    }
                } else {
                    1.0
                };
                let (x, y) = tile_position(index);
                draw_tile(board[index], x, y, scale);
            }
        }
        draw_text(
            "Arrows / WASD: move    U: undo    R: restart",
            42.0,
            727.0,
            18.0,
            ink,
        );
        set_default_camera();
        next_frame().await;
    }
}
`;

export const game2048Board = `pub struct Motion {
    pub from: usize,
    pub to: usize,
    pub value: u32,
}

// Visit each row or column starting from the direction of motion.
fn cell(direction: usize, lane: usize, step: usize) -> usize {
    match direction {
        0 => lane * 4 + step,
        1 => lane * 4 + 3 - step,
        2 => step * 4 + lane,
        _ => (3 - step) * 4 + lane,
    }
}
pub fn slide(board: &[u32; 16], direction: usize) -> ([u32; 16], u32, Vec<Motion>, [bool; 16]) {
    let mut next = [0_u32; 16];
    let mut gained = 0_u32;
    let mut plan = Vec::new();
    let mut merged = [false; 16];
    for lane in 0..4 {
        let mut packed = Vec::new();
        for step in 0..4 {
            let from = cell(direction, lane, step);
            if board[from] != 0 {
                packed.push((from, board[from]));
            }
        }
        let mut read = 0;
        let mut write = 0;
        while read < packed.len() {
            let to = cell(direction, lane, write);
            let (from, value) = packed[read];
            plan.push(Motion { from, to, value });
            let combine = read + 1 < packed.len() && value == packed[read + 1].1;
            if combine {
                let other = packed[read + 1];
                plan.push(Motion {
                    from: other.0,
                    to,
                    value: other.1,
                });
                next[to] = value.saturating_mul(2);
                gained = gained.saturating_add(next[to]);
                merged[to] = true;
                read += 2;
            } else {
                next[to] = value;
                read += 1;
            }
            write += 1;
        }
    }
    (next, gained, plan, merged)
}
pub fn spawn_animated(board: &mut [u32; 16], seed: &mut u32) -> Option<usize> {
    let before = *board;
    spawn(board, seed);
    (0..16).find(|&i| before[i] == 0 && board[i] != 0)
}
fn random(seed: &mut u32) -> u32 {
    *seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
    *seed
}
fn spawn(board: &mut [u32; 16], seed: &mut u32) {
    let empty: Vec<usize> = (0..16).filter(|&i| board[i] == 0).collect();
    if empty.is_empty() {
        return;
    }
    let index = empty[random(seed) as usize % empty.len()];
    board[index] = if random(seed) % 10 == 0 { 4 } else { 2 };
}
pub fn starting_board(seed: &mut u32) -> [u32; 16] {
    let mut board = [0; 16];
    spawn(&mut board, seed);
    spawn(&mut board, seed);
    board
}
pub fn has_moves(board: &[u32; 16]) -> bool {
    for row in 0..4 {
        for col in 0..4 {
            let i = row * 4 + col;
            if board[i] == 0
                || (col < 3 && board[i] == board[i + 1])
                || (row < 3 && board[i] == board[i + 4])
            {
                return true;
            }
        }
    }
    false
}
`;

export const game2048Drawing = `use macroquad::prelude::*;

pub fn tile_position(index: usize) -> (f32, f32) {
    (
        42.0 + (index % 4) as f32 * 132.0,
        170.0 + (index / 4) as f32 * 132.0,
    )
}
pub fn draw_tile(value: u32, x: f32, y: f32, scale: f32) {
    let size = 120.0 * scale;
    draw_rectangle(
        x + 60.0 - size * 0.5,
        y + 60.0 - size * 0.5,
        size,
        size,
        tile_color(value),
    );
    let label = value.to_string();
    let font_size = if label.len() <= 3 {
        42
    } else if label.len() <= 5 {
        32
    } else {
        18
    };
    let text = measure_text(&label, None, font_size, 1.0);
    let ink = if value <= 4 {
        Color::from_rgba(119, 110, 101, 255)
    } else {
        WHITE
    };
    draw_text_ex(
        &label,
        x + (120.0 - text.width * scale) * 0.5,
        y + 60.0 + text.height * scale * 0.5,
        TextParams {
            font_size,
            font_scale: scale,
            color: ink,
            ..Default::default()
        },
    );
}
pub fn tile_color(value: u32) -> Color {
    let (r, g, b) = match value {
        0 => (203, 193, 181),
        2 => (236, 228, 219),
        4 => (235, 225, 203),
        8 => (232, 180, 130),
        16 => (227, 153, 103),
        32 => (223, 129, 101),
        64 => (246, 94, 59),
        128 => (237, 207, 114),
        256 => (237, 204, 97),
        512 => (237, 200, 80),
        1024 => (237, 197, 63),
        2048 => (237, 194, 46),
        _ => (60, 58, 50),
    };
    Color::from_rgba(r, g, b, 255)
}
`;

export const game2048AnimFiles = {
  "src/main.rs":game2048Anim, "src/board.rs":game2048Board, "src/drawing.rs":game2048Drawing
};

// Preserve the previous demo source only for legacy project migration.
export const legacy2048Anim="use macroquad::prelude::*;\n\n// Arrow keys or WASD: slide. U: undo. R: new game. Click the canvas for keyboard focus.\n// Sliding and popping are separate phases, each 0.1 seconds by default.\nenum Animation { Idle, Sliding, Popping }\nstruct Motion { from: usize, to: usize, value: u32 }\n\n#[macroquad::main(\"2048 anim\")]\nasync fn main() {\n    let font = {\n        let mut loaded = load_ttf_font(\"clear-sans.bold.ttf\")\n            .await.expect(\"Clear Sans Bold could not be loaded\");\n        loaded.set_filter(FilterMode::Linear);\n        loaded\n    };\n    set_default_font(font);\n    let mut seed = 7_u32;\n    let mut board = starting_board(&mut seed);\n    let mut score = 0_u32;\n    let mut moves = 0_u32;\n    let mut previous_board = [0_u32; 16];\n    let mut previous_score = 0_u32;\n    let mut previous_seed = 0_u32;\n    let mut can_undo = false;\n    let mut background = Color::from_rgba(250, 248, 239, 255);\n    let mut board_color = Color::from_rgba(184, 173, 162, 255);\n    let mut animation = Animation::Idle;\n    let mut elapsed = 0.0_f32;\n    let mut motions: Vec<Motion> = Vec::new();\n    let mut merged = [false; 16];\n    let mut new_tile: Option<usize> = None;\n    let mut slide_duration = 0.1_f32;\n    let mut pop_duration = 0.1_f32;\n    let camera = Camera2D {\n        target: vec2(300.0, 370.0), zoom: vec2(2.0 / 600.0, 2.0 / 740.0),\n        ..Default::default()\n    };\n\n    loop {\n        if is_key_pressed(KeyCode::R) {\n            board = starting_board(&mut seed);\n            score = 0; moves = 0; can_undo = false;\n            animation = Animation::Idle; motions.clear(); new_tile = None;\n        }\n        if is_key_pressed(KeyCode::U) && can_undo {\n            board = previous_board; score = previous_score; seed = previous_seed;\n            moves = moves.saturating_sub(1); can_undo = false;\n            animation = Animation::Idle; motions.clear(); new_tile = None;\n        }\n        let direction = if is_key_pressed(KeyCode::Left) || is_key_pressed(KeyCode::A) { Some(0) }\n            else if is_key_pressed(KeyCode::Right) || is_key_pressed(KeyCode::D) { Some(1) }\n            else if is_key_pressed(KeyCode::Up) || is_key_pressed(KeyCode::W) { Some(2) }\n            else if is_key_pressed(KeyCode::Down) || is_key_pressed(KeyCode::S) { Some(3) }\n            else { None };\n        if let Some(direction) = direction {\n            // Finish the previous move before accepting another, even during a slide.\n            if matches!(animation, Animation::Sliding) { let _ = spawn_animated(&mut board, &mut seed); }\n            animation = Animation::Idle;\n            motions.clear();\n            let (next, gained, plan, merge_mask) = slide(&board, direction);\n            if next != board {\n                previous_board = board; previous_score = score; previous_seed = seed; can_undo = true;\n                board = next; score = score.saturating_add(gained); moves = moves.saturating_add(1);\n                motions = plan; merged = merge_mask; new_tile = None;\n                animation = Animation::Sliding; elapsed = 0.0;\n            }\n        }\n        elapsed += get_frame_time().min(0.05);\n        if matches!(animation, Animation::Sliding) && elapsed >= slide_duration.max(0.01) {\n            new_tile = spawn_animated(&mut board, &mut seed);\n            animation = Animation::Popping; elapsed = 0.0;\n        }\n        if matches!(animation, Animation::Popping) && elapsed >= pop_duration.max(0.01) {\n            animation = Animation::Idle; motions.clear(); new_tile = None;\n        }\n\n        clear_background(background);\n        set_camera(&camera);\n        let ink = Color::from_rgba(119, 110, 101, 255);\n        draw_text(\"2048\", 42.0, 85.0, 64.0, ink);\n        draw_text(&format!(\"Score: {}\", score), 320.0, 65.0, 27.0, ink);\n        draw_text(&format!(\"Moves: {}\", moves), 320.0, 95.0, 21.0, ink);\n        let message = if !has_moves(&board) { \"No moves left! R: new game / U: undo\" }\n            else if board.iter().any(|&v| v >= 2048) { \"2048! Keep going, or press R for a new game.\" }\n            else { \"Join matching tiles to reach 2048.\" };\n        draw_text(message, 42.0, 135.0, 20.0, ink);\n        draw_rectangle(30.0, 158.0, 540.0, 540.0, board_color);\n        for index in 0..16 {\n            let (x, y) = tile_position(index);\n            draw_rectangle(x, y, 120.0, 120.0, tile_color(0));\n        }\n        if matches!(animation, Animation::Sliding) {\n            let t = (elapsed / slide_duration.max(0.01)).clamp(0.0, 1.0);\n            let t = t * t * (3.0 - 2.0 * t);\n            for motion in &motions {\n                let (x1, y1) = tile_position(motion.from);\n                let (x2, y2) = tile_position(motion.to);\n                draw_tile(motion.value, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 1.0);\n            }\n        } else {\n            let t = (elapsed / pop_duration.max(0.01)).clamp(0.0, 1.0);\n            for index in 0..16 {\n                if board[index] == 0 { continue; }\n                let scale = if matches!(animation, Animation::Popping) {\n                    if new_tile == Some(index) { 0.2 + 0.8 * t }\n                    else if merged[index] { 1.0 + 0.14 * (t * std::f32::consts::PI).sin() }\n                    else { 1.0 }\n                } else { 1.0 };\n                let (x, y) = tile_position(index);\n                draw_tile(board[index], x, y, scale);\n            }\n        }\n        draw_text(\"Arrows / WASD: move    U: undo    R: restart\", 42.0, 727.0, 18.0, ink);\n        set_default_camera();\n        next_frame().await;\n    }\n}\n\n// Visit each row or column starting from the direction of motion.\nfn cell(direction: usize, lane: usize, step: usize) -> usize {\n    match direction { 0 => lane * 4 + step, 1 => lane * 4 + 3 - step,\n        2 => step * 4 + lane, _ => (3 - step) * 4 + lane }\n}\nfn slide(board: &[u32; 16], direction: usize) -> ([u32; 16], u32, Vec<Motion>, [bool; 16]) {\n    let mut next = [0_u32; 16];\n    let mut gained = 0_u32;\n    let mut plan = Vec::new();\n    let mut merged = [false; 16];\n    for lane in 0..4 {\n        let mut packed = Vec::new();\n        for step in 0..4 {\n            let from = cell(direction, lane, step);\n            if board[from] != 0 { packed.push((from, board[from])); }\n        }\n        let mut read = 0;\n        let mut write = 0;\n        while read < packed.len() {\n            let to = cell(direction, lane, write);\n            let (from, value) = packed[read];\n            plan.push(Motion { from, to, value });\n            let combine = read + 1 < packed.len() && value == packed[read + 1].1;\n            if combine {\n                let other = packed[read + 1];\n                plan.push(Motion { from: other.0, to, value: other.1 });\n                next[to] = value.saturating_mul(2);\n                gained = gained.saturating_add(next[to]);\n                merged[to] = true; read += 2;\n            } else { next[to] = value; read += 1; }\n            write += 1;\n        }\n    }\n    (next, gained, plan, merged)\n}\nfn tile_position(index: usize) -> (f32, f32) {\n    (42.0 + (index % 4) as f32 * 132.0, 170.0 + (index / 4) as f32 * 132.0)\n}\nfn draw_tile(value: u32, x: f32, y: f32, scale: f32) {\n    let size = 120.0 * scale;\n    draw_rectangle(x + 60.0 - size * 0.5, y + 60.0 - size * 0.5, size, size, tile_color(value));\n    let label = value.to_string();\n    let font_size = if label.len() <= 3 { 42 } else if label.len() <= 5 { 32 } else { 18 };\n    let text = measure_text(&label, None, font_size, 1.0);\n    let ink = if value <= 4 { Color::from_rgba(119, 110, 101, 255) } else { WHITE };\n    draw_text_ex(&label, x + (120.0 - text.width * scale) * 0.5,\n        y + 60.0 + text.height * scale * 0.5, TextParams {\n            font_size, font_scale: scale, color: ink, ..Default::default()\n        });\n}\nfn spawn_animated(board: &mut [u32; 16], seed: &mut u32) -> Option<usize> {\n    let before = *board;\n    spawn(board, seed);\n    (0..16).find(|&i| before[i] == 0 && board[i] != 0)\n}\nfn random(seed: &mut u32) -> u32 {\n    *seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);\n    *seed\n}\nfn spawn(board: &mut [u32; 16], seed: &mut u32) {\n    let empty: Vec<usize> = (0..16).filter(|&i| board[i] == 0).collect();\n    if empty.is_empty() { return; }\n    let index = empty[random(seed) as usize % empty.len()];\n    board[index] = if random(seed) % 10 == 0 { 4 } else { 2 };\n}\nfn starting_board(seed: &mut u32) -> [u32; 16] {\n    let mut board = [0; 16]; spawn(&mut board, seed); spawn(&mut board, seed); board\n}\nfn has_moves(board: &[u32; 16]) -> bool {\n    for row in 0..4 { for col in 0..4 {\n        let i = row * 4 + col;\n        if board[i] == 0 || (col < 3 && board[i] == board[i + 1])\n            || (row < 3 && board[i] == board[i + 4]) { return true; }\n    }}\n    false\n}\nfn tile_color(value: u32) -> Color {\n    let (r, g, b) = match value {\n        0 => (203, 193, 181), 2 => (236, 228, 219), 4 => (235, 225, 203),\n        8 => (232, 180, 130), 16 => (227, 153, 103), 32 => (223, 129, 101),\n        64 => (246, 94, 59), 128 => (237, 207, 114), 256 => (237, 204, 97),\n        512 => (237, 200, 80), 1024 => (237, 197, 63), 2048 => (237, 194, 46),\n        _ => (60, 58, 50),\n    };\n    Color::from_rgba(r, g, b, 255)\n}\n";
