import{macroquadExamples,macroquadMeta}from'./macroquad-examples.mjs';
import{webAsset}from'./web-asset.mjs';
import{game2048Anim,game2048AnimFiles}from'./game-2048-anim.mjs';
import{game2048}from'./game-2048.mjs';
import{flappyBird}from'./flappy-bird.mjs';
import{reprocessingExamples,reprocessingMeta}from'./reprocessing-examples.mjs';
import{communityExamples,communityMeta}from'./community-examples.mjs';
export const exampleMeta={...macroquadMeta,...reprocessingMeta,...communityMeta,'Flappy Bird':{aspect:400/640},'2048':{aspect:600/740},'2048 anim':{aspect:600/740}};
for(const name of [...Object.keys(reprocessingExamples),...Object.keys(communityExamples),'Flappy Bird','2048','2048 anim'])exampleMeta[name]={...exampleMeta[name],group:'Reprocessing'};
export const exampleFiles={'2048 anim':game2048AnimFiles};
export const examples={
...macroquadExamples,
'Web asset':webAsset,
'Flappy Bird':flappyBird,
'2048':game2048,
'2048 anim':game2048Anim,
...reprocessingExamples,
...communityExamples,
'Bouncing ball':`use macroquad::prelude::*;

#[macroquad::main("Bouncing ball")]
async fn main() {
    let mut position = vec2(120.0, 160.0);
    let mut velocity = vec2(145.0, 110.0);
    let radius = 24.0;

    loop {
        position += velocity * get_frame_time().min(0.05);
        if position.x < radius || position.x > screen_width() - radius {
            position.x = position.x.clamp(radius, screen_width() - radius);
            velocity.x = -velocity.x;
        }
        if position.y < radius || position.y > screen_height() - radius {
            position.y = position.y.clamp(radius, screen_height() - radius);
            velocity.y = -velocity.y;
        }
        clear_background(Color::from_rgba(16, 22, 31, 255));
        draw_circle(position.x, position.y, radius, SKYBLUE);
        draw_circle_lines(position.x, position.y, radius + 7.0, 2.0, DARKBLUE);
        next_frame().await;
    }
}
`,
'Click to paint':`use macroquad::prelude::*;

#[macroquad::main("Click to paint")]
async fn main() {
    let mut dots: Vec<Vec2> = Vec::new();
    let mut hue = 0.0_f32;

    loop {
        if is_mouse_button_pressed(MouseButton::Left) {
            let (x, y) = mouse_position();
            dots.push(vec2(x, y));
        }
        hue += get_frame_time();
        clear_background(Color::from_rgba(16, 22, 31, 255));
        for dot in &dots {
            draw_circle(dot.x, dot.y, 18.0, GOLD);
            draw_circle_lines(dot.x, dot.y, 24.0, 1.0, ORANGE);
        }
        next_frame().await;
    }
}
`,
'Custom state':`use macroquad::prelude::*;

struct Player {
    position: Vec2,
    clicks: u32,
}

#[macroquad::main("Custom state")]
async fn main() {
    let mut player = Player {
        position: vec2(240.0, 200.0),
        clicks: 0,
    };
    let mut scratch = std::cell::Cell::new(0_u32);

    loop {
        if is_mouse_button_pressed(MouseButton::Left) {
            let (x, y) = mouse_position();
            player.position = vec2(x, y);
            player.clicks += 1;
            scratch.set(scratch.get() + 1);
        }
        clear_background(Color::from_rgba(16, 22, 31, 255));
        draw_rectangle(
            player.position.x - 24.0,
            player.position.y - 24.0,
            48.0,
            48.0,
            PINK,
        );
        draw_text(
            &format!("Clicks: {} | scratch: {}", player.clicks, scratch.get()),
            24.0,
            36.0,
            24.0,
            WHITE,
        );
        next_frame().await;
    }
}
`};
