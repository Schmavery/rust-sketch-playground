export const webAsset = `use macroquad::prelude::*;

// A remote image, loaded with the same API as a local project asset.
// Request PNG: Macroquad enables PNG/TGA image decoding by default.
// First run fetches from Cataas; the editor caches it and Save HTML embeds it.
#[macroquad::main("Web asset")]
async fn main() {
    let image = load_texture("https://cataas.com/cat?type=square&format=png").await;
    let mut tint = WHITE;
    let mut scale = 0.85_f32;
    loop {
        clear_background(Color::from_rgba(22, 27, 38, 255));
        if let Ok(ref cat) = image {
            let fit = (screen_width() / cat.width()).min(screen_height() / cat.height());
            let size = vec2(cat.width(), cat.height()) * fit * scale;
            draw_texture_ex(
                cat,
                (screen_width() - size.x) / 2.0,
                (screen_height() - size.y) / 2.0,
                tint,
                DrawTextureParams {
                    dest_size: Some(size),
                    ..Default::default()
                },
            );
        } else {
            draw_text(
                "Could not load cat image. Check your connection.",
                20.0,
                50.0,
                20.0,
                WHITE,
            );
        }
        next_frame().await;
    }
}
`;
