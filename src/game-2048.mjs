// A compact Macroquad adaptation of bsansouci/reprocessing-example's 2048 branch.
export const game2048 = `use macroquad::prelude::*;

// Arrow keys or WASD: slide. U: undo. R: new game. Click the canvas for keyboard focus.
#[macroquad::main("2048")]
async fn main() {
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
        }
        if is_key_pressed(KeyCode::U) && can_undo {
            board = previous_board;
            score = previous_score;
            seed = previous_seed;
            moves = moves.saturating_sub(1);
            can_undo = false;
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
            let (next, gained) = slide(&board, direction);
            if next != board {
                previous_board = board;
                previous_score = score;
                previous_seed = seed;
                can_undo = true;
                board = next;
                score = score.saturating_add(gained);
                moves = moves.saturating_add(1);
                spawn(&mut board, &mut seed);
            }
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
        for row in 0..4 {
            for col in 0..4 {
                let value = board[row * 4 + col];
                let x = 42.0 + col as f32 * 132.0;
                let y = 170.0 + row as f32 * 132.0;
                draw_rectangle(x, y, 120.0, 120.0, tile_color(value));
                if value != 0 {
                    let label = value.to_string();
                    let font_size = if label.len() <= 3 {
                        42
                    } else if label.len() <= 5 {
                        32
                    } else {
                        18
                    };
                    let size = measure_text(&label, None, font_size, 1.0);
                    draw_text(
                        &label,
                        x + (120.0 - size.width) * 0.5,
                        y + 60.0 + size.height * 0.5,
                        font_size as f32,
                        if value <= 4 { ink } else { WHITE },
                    );
                }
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

// Visit each row or column starting from the direction of motion.
fn cell(direction: usize, lane: usize, step: usize) -> usize {
    match direction {
        0 => lane * 4 + step,
        1 => lane * 4 + 3 - step,
        2 => step * 4 + lane,
        _ => (3 - step) * 4 + lane,
    }
}
fn slide(board: &[u32; 16], direction: usize) -> ([u32; 16], u32) {
    let mut next = [0_u32; 16];
    let mut gained = 0_u32;
    for lane in 0..4 {
        let mut packed = Vec::new();
        for step in 0..4 {
            let value = board[cell(direction, lane, step)];
            if value != 0 {
                packed.push(value);
            }
        }
        let mut read = 0;
        let mut write = 0;
        while read < packed.len() {
            let mut value = packed[read];
            if read + 1 < packed.len() && value == packed[read + 1] {
                value = value.saturating_mul(2);
                gained = gained.saturating_add(value);
                read += 1;
            }
            next[cell(direction, lane, write)] = value;
            write += 1;
            read += 1;
        }
    }
    (next, gained)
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
fn starting_board(seed: &mut u32) -> [u32; 16] {
    let mut board = [0; 16];
    spawn(&mut board, seed);
    spawn(&mut board, seed);
    board
}
fn has_moves(board: &[u32; 16]) -> bool {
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
fn tile_color(value: u32) -> Color {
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
