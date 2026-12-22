fn main() {
  let build_time = std::time::SystemTime::now()
    .duration_since(std::time::UNIX_EPOCH)
    .map(|d| d.as_secs())
    .unwrap_or(0);
  println!("cargo:rustc-env=LYANG_BUILD_TIME={}", build_time);
  tauri_build::build()
}
