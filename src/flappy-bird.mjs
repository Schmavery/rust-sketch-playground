// Gameplay adapted from bsansouci/reprocessing-example, livestream-flappybird branch.
// Original sprite sheet is included in the project assets.
export const flappyBird = `use macroquad::prelude::*;

// Space or click: flap / start / play again. R: restart.
// Try editing bird_color, pipe_color, gravity, or jump_force in State.
enum Phase {
    Ready,
    Running,
    Falling,
    GameOver,
}
struct Pipe {
    x: f32,
    gap_y: f32,
    passed: bool,
}

#[macroquad::main("Flappy Bird")]
async fn main() {
    let sprites = load_texture("flappy.png")
        .await
        .expect("Flappy Bird sprite sheet could not be loaded");
    sprites.set_filter(FilterMode::Nearest);
    rand::srand(7);
    let mut bird_y = 200.0_f32;
    let mut bird_velocity = 0.0_f32;
    let mut pipes = initial_pipes();
    let mut phase = Phase::Ready;
    let mut score = 0_u32;
    let mut bird_color = WHITE;
    let mut pipe_color = WHITE;
    let mut scroll = 0.0_f32;
    let mut wing_time = 0.0_f32;
    let mut gravity = 800.0_f32;
    let mut jump_force = -350.0_f32;
    let camera = Camera2D {
        target: vec2(200.0, 320.0),
        zoom: vec2(2.0 / 400.0, 2.0 / 640.0),
        ..Default::default()
    };
    let bird_x = 70.0;
    let radius = 17.0;
    let floor = 500.0;
    let half_gap = 70.0;

    loop {
        let flap = is_key_pressed(KeyCode::Space) || is_mouse_button_pressed(MouseButton::Left);
        if is_key_pressed(KeyCode::R) || (flap && matches!(phase, Phase::GameOver)) {
            bird_y = 200.0;
            bird_velocity = 0.0;
            pipes = initial_pipes();
            score = 0;
            phase = Phase::Ready;
            scroll = 0.0;
        }
        if flap && matches!(phase, Phase::Ready | Phase::Running) {
            phase = Phase::Running;
            bird_velocity = jump_force;
        }
        let dt = get_frame_time().min(0.04);
        wing_time += dt;
        if matches!(phase, Phase::Ready | Phase::Running) {
            scroll += 175.0 * dt;
        }
        if matches!(phase, Phase::Running) {
            for pipe in &mut pipes {
                pipe.x -= 175.0 * dt;
                if !pipe.passed && pipe.x + 50.0 < bird_x {
                    pipe.passed = true;
                    score = score.saturating_add(1);
                }
            }
            let mut farthest = pipes.iter().fold(400.0_f32, |x, p| x.max(p.x));
            for pipe in &mut pipes {
                if pipe.x + 50.0 < 0.0 {
                    farthest += rand::gen_range(200.0, 300.0);
                    pipe.x = farthest;
                    pipe.gap_y = rand::gen_range(130.0, 370.0);
                    pipe.passed = false;
                }
            }
        }
        if matches!(phase, Phase::Running | Phase::Falling) {
            bird_velocity += gravity * dt;
            bird_y += bird_velocity * dt;
            if bird_y < radius {
                bird_y = radius;
                bird_velocity = bird_velocity.max(0.0);
            }
            let bird = Circle::new(bird_x, bird_y, radius);
            if matches!(phase, Phase::Running)
                && pipes.iter().any(|p| {
                    bird.overlaps_rect(&Rect::new(p.x, 0.0, 50.0, p.gap_y - half_gap))
                        || bird.overlaps_rect(&Rect::new(
                            p.x,
                            p.gap_y + half_gap,
                            50.0,
                            floor - p.gap_y - half_gap,
                        ))
                })
            {
                phase = Phase::Falling;
            }
            if bird_y >= floor - radius {
                bird_y = floor - radius;
                phase = Phase::GameOver;
            }
        }

        clear_background(Color::from_rgba(133, 204, 218, 255));
        set_camera(&camera);
        for tile in 0..2 {
            draw_texture_ex(
                &sprites,
                tile as f32 * 400.0 - (scroll * 0.3).rem_euclid(400.0),
                0.0,
                WHITE,
                DrawTextureParams {
                    source: Some(Rect::new(146.0, 0.0, 144.0, 256.0)),
                    dest_size: Some(vec2(400.0, 640.0)),
                    ..Default::default()
                },
            );
        }
        for pipe in &pipes {
            let source = Some(Rect::new(0.0, 323.0, 26.0, 160.0));
            draw_texture_ex(
                &sprites,
                pipe.x,
                pipe.gap_y - half_gap - 350.0,
                pipe_color,
                DrawTextureParams {
                    source,
                    dest_size: Some(vec2(50.0, 350.0)),
                    flip_y: true,
                    ..Default::default()
                },
            );
            draw_texture_ex(
                &sprites,
                pipe.x,
                pipe.gap_y + half_gap,
                pipe_color,
                DrawTextureParams {
                    source,
                    dest_size: Some(vec2(50.0, 350.0)),
                    ..Default::default()
                },
            );
        }
        for tile in 0..2 {
            draw_texture_ex(
                &sprites,
                tile as f32 * 400.0 - scroll.rem_euclid(400.0),
                floor,
                WHITE,
                DrawTextureParams {
                    source: Some(Rect::new(292.0, 0.0, 168.0, 56.0)),
                    dest_size: Some(vec2(400.0, 140.0)),
                    ..Default::default()
                },
            );
        }
        let wing = (wing_time * 10.0) as usize % 3;
        draw_texture_ex(
            &sprites,
            bird_x - 20.0,
            bird_y - 20.0,
            bird_color,
            DrawTextureParams {
                source: Some(Rect::new(115.0, 378.0 + wing as f32 * 26.0, 17.0, 17.0)),
                dest_size: Some(vec2(40.0, 40.0)),
                rotation: ((bird_velocity + 200.0) / 500.0 - 1.0).clamp(-1.0, 1.0),
                ..Default::default()
            },
        );
        let score_text = format!("{}", score);
        draw_text(&score_text, 185.0, 80.0, 48.0, WHITE);
        if matches!(phase, Phase::Ready) {
            draw_text("FLAPPY BIRD", 95.0, 285.0, 32.0, WHITE);
            draw_text("Space or click to flap", 80.0, 320.0, 20.0, DARKBLUE);
        }
        if matches!(phase, Phase::GameOver) {
            draw_texture_ex(
                &sprites,
                54.5,
                240.0,
                WHITE,
                DrawTextureParams {
                    source: Some(Rect::new(395.0, 59.0, 97.0, 21.0)),
                    dest_size: Some(vec2(291.0, 63.0)),
                    ..Default::default()
                },
            );
            draw_text("Space or click to play again", 65.0, 320.0, 18.0, DARKBROWN);
        }
        set_default_camera();
        next_frame().await;
    }
}

fn initial_pipes() -> Vec<Pipe> {
    vec![
        Pipe {
            x: 260.0,
            gap_y: 230.0,
            passed: false,
        },
        Pipe {
            x: 490.0,
            gap_y: 310.0,
            passed: false,
        },
        Pipe {
            x: 720.0,
            gap_y: 180.0,
            passed: false,
        },
    ]
}
`;
