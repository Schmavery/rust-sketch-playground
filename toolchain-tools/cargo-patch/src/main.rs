// Run upstream cargo-patch with this project's compatible, committed lockfile.
fn main() -> Result<(), Box<dyn std::error::Error>> {
    cargo_patch::patch()?;
    Ok(())
}
