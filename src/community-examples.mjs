// Macroquad adaptations of the Reprocessing community sketches credited in THIRD_PARTY_NOTICES.md.
export const communityExamples = {
'Flow Field': `use macroquad::prelude::*;
use noise::{NoiseFn, Perlin};

// G: force grid, C: color, R: restart. Click the canvas before using keys.
struct Particle {
    position: Vec2,
    velocity: Vec2,
}

#[macroquad::main("Flow Field")]
async fn main() {
    rand::srand(7);
    let mut particles = make_particles();
    let mut z = 0.0_f64;
    let mut show_grid = false;
    let mut colorful = false;
    let noise = Perlin::new(7);
    let trail = render_target(900, 560);
    trail.texture.set_filter(FilterMode::Linear);
    let camera = Camera2D {
        render_target: Some(trail.clone()),
        ..Camera2D::from_display_rect(Rect::new(0.0, 0.0, 900.0, 560.0))
    };
    set_camera(&camera);
    clear_background(WHITE);
    set_default_camera();

    loop {
        let restart = is_key_pressed(KeyCode::R);
        let toggle_grid = is_key_pressed(KeyCode::G);
        if toggle_grid {
            show_grid = !show_grid;
        }
        if is_key_pressed(KeyCode::C) {
            colorful = !colorful;
        }
        if restart {
            particles = make_particles();
            z += 100.0;
        }
        set_camera(&camera);
        if restart || toggle_grid || show_grid {
            clear_background(WHITE);
        }
        let color = if colorful {
            Color::new(
                channel(&noise, z / 20.0),
                channel(&noise, z / 20.0 + 100.0),
                channel(&noise, z / 20.0 + 200.0),
                0.035,
            )
        } else {
            Color::new(0.0, 0.0, 0.0, 0.035)
        };
        let mut field = Vec::new();
        for y in 0..56 {
            for x in 0..90 {
                let angle = ((noise.get([x as f64 * 0.025, y as f64 * 0.025, z]) + 1.0) * 0.5)
                    as f32
                    * std::f32::consts::TAU
                    * 4.0;
                let force = vec2(angle.cos(), angle.sin());
                field.push(force * 0.3);
                if show_grid {
                    let p = vec2(x as f32 * 10.0, y as f32 * 10.0);
                    draw_line(
                        p.x,
                        p.y,
                        p.x + force.x * 8.0,
                        p.y + force.y * 8.0,
                        1.0,
                        Color::new(0.0, 0.0, 0.0, 0.2),
                    );
                }
            }
        }
        for particle in &mut particles {
            let x = (particle.position.x / 10.0) as usize;
            let y = (particle.position.y / 10.0) as usize;
            particle.velocity =
                (particle.velocity + field[y.min(55) * 90 + x.min(89)]).clamp_length_max(4.0);
            let previous = particle.position;
            let next = previous + particle.velocity;
            particle.position = vec2(next.x.rem_euclid(900.0), next.y.rem_euclid(560.0));
            if !show_grid && next == particle.position {
                draw_line(previous.x, previous.y, next.x, next.y, 1.0, color);
            }
        }
        set_default_camera();
        clear_background(WHITE);
        draw_texture_ex(
            &trail.texture,
            0.0,
            0.0,
            WHITE,
            DrawTextureParams {
                dest_size: Some(vec2(screen_width(), screen_height())),
                flip_y: true,
                ..Default::default()
            },
        );
        z += 0.01;
        next_frame().await;
    }
}

fn make_particles() -> Vec<Particle> {
    (0..2000)
        .map(|_| Particle {
            position: vec2(rand::gen_range(0.0, 900.0), rand::gen_range(0.0, 560.0)),
            velocity: Vec2::ZERO,
        })
        .collect()
}
fn channel(noise: &Perlin, z: f64) -> f32 {
    ((noise.get([0.0, 0.0, z]) + 1.0) * 0.5) as f32
}
`,
'L-system Plant': `use macroquad::prelude::*;

// Space: grow one generation (up to six). R: return to the seed.
#[macroquad::main("L-system Plant")]
async fn main() {
    let mut generation = 5_usize;
    let mut sentence = grow(5);
    let angle = 25.0_f32.to_radians();
    loop {
        if is_key_pressed(KeyCode::Space) && generation < 6 {
            generation += 1;
            sentence = grow(generation);
        }
        if is_key_pressed(KeyCode::R) {
            generation = 0;
            sentence = "X".into();
        }
        clear_background(Color::from_rgba(51, 51, 51, 255));
        let scale = screen_height() / 600.0;
        let length = 200.0 * 0.5_f32.powi(generation as i32) * scale;
        let mut position = vec2(screen_width() * 0.5, screen_height());
        let mut heading = -std::f32::consts::FRAC_PI_2;
        let mut stack: Vec<(Vec2, f32)> = Vec::new();
        for symbol in sentence.chars() {
            match symbol {
                'F' => {
                    let next = position + vec2(heading.cos(), heading.sin()) * length;
                    draw_line(
                        position.x,
                        position.y,
                        next.x,
                        next.y,
                        scale.max(1.0),
                        Color::from_rgba(113, 247, 159, 190),
                    );
                    position = next;
                }
                '+' => heading += angle,
                '-' => heading -= angle,
                '[' => stack.push((position, heading)),
                ']' => {
                    if let Some(saved) = stack.pop() {
                        position = saved.0;
                        heading = saved.1;
                    }
                }
                _ => {}
            }
        }
        next_frame().await;
    }
}

fn grow(generations: usize) -> String {
    let mut sentence = String::from("X");
    for _ in 0..generations {
        let mut next = String::new();
        for symbol in sentence.chars() {
            match symbol {
                'X' => next.push_str("F+[[X]-X]-F[-FX]+X"),
                'F' => next.push_str("FF"),
                other => next.push(other),
            }
        }
        sentence = next;
    }
    sentence
}
`,
'Game of Life': `use macroquad::prelude::*;

// Space: pause. R: randomize. Click or drag to paint living cells.
const SIZE: usize = 60;
#[macroquad::main("Game of Life")]
async fn main() {
    rand::srand(7);
    let mut cells = random_cells();
    let mut elapsed = 0.0_f32;
    let mut paused = false;
    loop {
        if is_key_pressed(KeyCode::Space) {
            paused = !paused;
        }
        if is_key_pressed(KeyCode::R) {
            cells = random_cells();
            elapsed = 0.0;
        }
        if is_mouse_button_down(MouseButton::Left) {
            let (x, y) = mouse_position();
            let col = (x / screen_width() * SIZE as f32) as usize;
            let row = (y / screen_height() * SIZE as f32) as usize;
            if x >= 0.0 && y >= 0.0 && col < SIZE && row < SIZE {
                cells[row * SIZE + col] = true;
            }
        }
        elapsed += get_frame_time();
        if !paused && elapsed >= 0.2 {
            cells = step(&cells);
            elapsed = 0.0;
        }
        clear_background(BLACK);
        let width = screen_width() / SIZE as f32;
        let height = screen_height() / SIZE as f32;
        for row in 0..SIZE {
            for col in 0..SIZE {
                if cells[row * SIZE + col] {
                    let color =
                        Color::new(1.0, col as f32 / SIZE as f32, row as f32 / SIZE as f32, 1.0);
                    draw_rectangle(
                        col as f32 * width,
                        row as f32 * height,
                        (width - 1.0).max(1.0),
                        (height - 1.0).max(1.0),
                        color,
                    );
                }
            }
        }
        next_frame().await;
    }
}

fn random_cells() -> Vec<bool> {
    (0..SIZE * SIZE)
        .map(|_| rand::gen_range(0.0, 1.0) < 0.5)
        .collect()
}
fn step(cells: &[bool]) -> Vec<bool> {
    let mut next = vec![false; SIZE * SIZE];
    for row in 0..SIZE {
        for col in 0..SIZE {
            let mut neighbors = 0;
            for dy in -1_i32..=1 {
                for dx in -1_i32..=1 {
                    if dx == 0 && dy == 0 {
                        continue;
                    }
                    let x = col as i32 + dx;
                    let y = row as i32 + dy;
                    if x >= 0
                        && y >= 0
                        && x < SIZE as i32
                        && y < SIZE as i32
                        && cells[y as usize * SIZE + x as usize]
                    {
                        neighbors += 1;
                    }
                }
            }
            next[row * SIZE + col] = neighbors == 3 || (neighbors == 2 && cells[row * SIZE + col]);
        }
    }
    next
}
`,
'Pong': `use macroquad::prelude::*;

// Space: serve. Left/Right or A/D: move the bottom paddle. CPU plays at the top.
#[macroquad::main("Pong")]
async fn main() {
    let mut started = false;
    let mut score = (0_i32, 0_i32);
    let mut player_x = 235.0_f32;
    let mut cpu_x = 235.0_f32;
    let mut ball = vec2(300.0, 300.0);
    let mut velocity = vec2(120.0, 200.0);
    let camera = Camera2D {
        target: vec2(300.0, 300.0),
        zoom: vec2(2.0 / 600.0, 2.0 / 600.0),
        ..Default::default()
    };
    loop {
        let dt = get_frame_time().min(0.033);
        if is_key_pressed(KeyCode::Space) {
            started = true;
        }
        let left = is_key_down(KeyCode::Left) || is_key_down(KeyCode::A);
        let right = is_key_down(KeyCode::Right) || is_key_down(KeyCode::D);
        player_x = (player_x + (right as i32 - left as i32) as f32 * 450.0 * dt).clamp(0.0, 470.0);
        if started {
            let distance = ball.x - (cpu_x + 65.0);
            if distance.abs() > 20.0 {
                cpu_x = (cpu_x + distance.signum() * 450.0 * dt).clamp(0.0, 470.0);
            }
            ball += velocity * dt;
            if ball.x < 20.0 {
                ball.x = 20.0;
                velocity.x = velocity.x.abs();
            }
            if ball.x > 580.0 {
                ball.x = 580.0;
                velocity.x = -velocity.x.abs();
            }
            let bottom = Rect::new(player_x, 565.0, 130.0, 30.0);
            let top = Rect::new(cpu_x, 5.0, 130.0, 30.0);
            if velocity.y > 0.0 && Circle::new(ball.x, ball.y, 20.0).overlaps_rect(&bottom) {
                ball.y = 545.0;
                velocity = vec2((ball.x - player_x - 65.0) * 8.0, -velocity.y.abs() - 50.0);
            }
            if velocity.y < 0.0 && Circle::new(ball.x, ball.y, 20.0).overlaps_rect(&top) {
                ball.y = 55.0;
                velocity = vec2((ball.x - cpu_x - 65.0) * 8.0, velocity.y.abs() + 50.0);
            }
            if ball.y < 0.0 || ball.y > 600.0 {
                if ball.y < 0.0 {
                    score.0 += 1;
                } else {
                    score.1 += 1;
                }
                started = false;
                ball = vec2(300.0, 300.0);
                velocity = vec2(120.0, 200.0);
                player_x = 235.0;
                cpu_x = 235.0;
            }
        }
        clear_background(Color::from_rgba(199, 217, 229, 255));
        set_camera(&camera);
        draw_rectangle(player_x, 565.0, 130.0, 30.0, BLACK);
        draw_rectangle(cpu_x, 5.0, 130.0, 30.0, BLACK);
        draw_circle(ball.x, ball.y, 20.0, BLACK);
        if !started {
            draw_text(
                &format!("Player: {}       CPU: {}", score.0, score.1),
                125.0,
                110.0,
                28.0,
                BLACK,
            );
            draw_text("Press Space", 225.0, 200.0, 28.0, BLACK);
        }
        set_default_camera();
        next_frame().await;
    }
}
`,
};
export const communityMeta = {
 'Flow Field': {aspect:900/560},
 'L-system Plant': {aspect:1},
 'Game of Life': {aspect:1},
 'Pong': {aspect:1},
};
