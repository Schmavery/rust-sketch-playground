// Ports of Schmavery/reprocessing examples (MIT). See THIRD_PARTY_NOTICES.md.
export const reprocessingExamples = {
'Purple Rain': `use macroquad::prelude::*;

// Reprocessing's examples/index.re: hold to pause, drag sideways to scrub time.
struct Drop {
    x: f32,
    y: f32,
    z: f32,
    speed: f32,
    color: Color,
    born: i32,
}

#[macroquad::main("Purple Rain")]
async fn main() {
    rand::srand(7);
    let mut drops: Vec<Drop> = (0..500)
        .map(|_| make_drop(screen_width(), -500, -50, 0))
        .collect();
    let mut running = true;
    let mut time = 0_i32;
    let mut previous_mouse = vec2(0.0, 0.0);

    loop {
        let (mx, my) = mouse_position();
        let mouse = vec2(mx, my);
        if is_mouse_button_pressed(MouseButton::Left) {
            running = false;
        }
        if is_mouse_button_released(MouseButton::Left) {
            running = true;
        }
        if is_mouse_button_down(MouseButton::Left) && !is_mouse_button_pressed(MouseButton::Left) {
            time += (mouse.x - previous_mouse.x) as i32;
        }
        previous_mouse = mouse;
        rand::srand(time as u64);
        clear_background(Color::from_rgba(230, 230, 250, 255));
        for drop in &mut drops {
            let y = drop.y + drop.speed * (time - drop.born) as f32;
            if y > screen_height() + 500.0 {
                *drop = make_drop(screen_width(), -500, -50, time);
            } else if y < -500.0 {
                *drop = make_drop(
                    screen_width(),
                    screen_height() as i32 + 50,
                    screen_height() as i32 + 500,
                    time,
                );
            }
            let y = drop.y + drop.speed * (time - drop.born) as f32;
            let radius = (1.0 + drop.z / 10.0).floor();
            draw_ellipse(drop.x, y, radius, drop.speed, 0.0, drop.color);
        }
        if running {
            time += 1;
        }
        next_frame().await;
    }
}

fn make_drop(width: f32, min_y: i32, max_y: i32, time: i32) -> Drop {
    let z = rand::gen_range(0, 20) as f32;
    let shade = rand::gen_range(0.3_f32, 1.0_f32);
    Drop {
        x: rand::gen_range(0, width as i32) as f32,
        y: rand::gen_range(min_y, max_y) as f32,
        z,
        speed: (5.0 + z * 0.5).floor(),
        color: Color::new(
            1.0 + (138.0 / 255.0 - 1.0) * shade,
            1.0 + (43.0 / 255.0 - 1.0) * shade,
            1.0 + (226.0 / 255.0 - 1.0) * shade,
            1.0,
        ),
        born: time,
    }
}
`,
'Red Square': `use macroquad::prelude::*;

// Reprocessing's examples/redsquare.re, in a 600 x 600 coordinate space.
#[macroquad::main("Red Square")]
async fn main() {
    let mut square_position = vec2(0.0, 0.0);
    let mut previous_mouse = vec2(0.0, 0.0);
    let square_size = 300.0;
    // Positive zoom.y makes this screen camera's Y axis point downward.
    let camera = Camera2D {
        target: vec2(300.0, 300.0),
        zoom: vec2(2.0 / 600.0, 2.0 / 600.0),
        ..Default::default()
    };

    loop {
        let (mx, my) = mouse_position();
        let mouse = camera.screen_to_world(vec2(mx, my));
        let previous_inside = previous_mouse.x > square_position.x
            && previous_mouse.x < square_position.x + square_size
            && previous_mouse.y > square_position.y
            && previous_mouse.y < square_position.y + square_size;
        if is_mouse_button_down(MouseButton::Left) && previous_inside {
            square_position += mouse - previous_mouse;
        }
        previous_mouse = mouse;
        clear_background(Color::from_rgba(150, 255, 255, 255));
        set_camera(&camera);
        draw_rectangle(
            square_position.x,
            square_position.y,
            square_size,
            square_size,
            Color::from_rgba(255, 0, 0, 255),
        );
        set_default_camera();
        next_frame().await;
    }
}
`,
'Noise': `use macroquad::prelude::*;
use noise::{NoiseFn, Perlin};

// Reprocessing's examples/noise.re: a 100 x 100 slice through 3D Perlin noise.
#[macroquad::main("Noise")]
async fn main() {
    let perlin = Perlin::new(7);
    let mut z = 0.01_f32;

    loop {
        clear_background(Color::from_rgba(230, 230, 250, 255));
        let resolution = 100;
        let width = screen_width() / resolution as f32;
        let height = screen_height() / resolution as f32;
        for i in 0..resolution {
            for j in 0..resolution {
                let noise = perlin.get([i as f64 * 0.03, j as f64 * 0.03, z as f64]);
                let shade = ((1.0 - noise) * 0.5) as f32;
                draw_rectangle(
                    i as f32 * width,
                    j as f32 * height,
                    width + 0.1,
                    height + 0.1,
                    Color::new(shade, shade, shade, 1.0),
                );
            }
        }
        z += 0.05;
        next_frame().await;
    }
}
`,
};
export const reprocessingMeta={
 'Purple Rain':{aspect:640/360,file:'index.re'},
 'Noise':{aspect:1,file:'noise.re'},
 'Red Square':{aspect:1,file:'redsquare.re'},
};
