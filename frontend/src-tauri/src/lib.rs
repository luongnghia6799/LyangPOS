use tauri_plugin_shell::ShellExt;
use std::sync::Mutex;
use tauri::Manager;
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize)]
struct PrinterInfo {
  name: String,
  is_default: bool,
  is_offline: bool,
}

#[derive(Debug, Serialize)]
struct PaperSizeInfo {
  name: String,
  width_mm: f64,
  height_mm: f64,
  is_default: bool,
}

#[derive(Debug, Serialize)]
struct PrinterPapersResponse {
  printer_name: String,
  default_paper_name: String,
  default_width_mm: f64,
  default_height_mm: f64,
  papers: Vec<PaperSizeInfo>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SilentPrintOptions {
  printer_name: Option<String>,
  copies: Option<i32>,
  landscape: Option<bool>,
  scale_factor: Option<f64>,
  page_width_mm: Option<f64>,
  page_height_mm: Option<f64>,
  color_mode: Option<String>, // "color" | "grayscale"
  should_print_backgrounds: Option<bool>,
}

struct SidecarState(Mutex<Option<tauri_plugin_shell::process::CommandChild>>);

#[tauri::command]
fn open_devtools(window: tauri::WebviewWindow) {
  if window.is_devtools_open() {
    window.close_devtools();
  } else {
    window.open_devtools();
  }
}

#[tauri::command]
fn set_window_colors(background_color: String, text_color: String) -> Result<(), String> {
  // A dummy/noop command to satisfy frontend invocation
  println!("Setting window colors: bg={}, text={}", background_color, text_color);
  Ok(())
}

#[cfg(target_os = "windows")]
unsafe fn clean_process_tree(pid: u32) {
  #[link(name = "kernel32")]
  extern "system" {
    fn CreateToolhelp32Snapshot(dw_flags: u32, th32_process_id: u32) -> isize;
    fn Process32FirstW(h_snapshot: isize, lppe: *mut PROCESSENTRY32W) -> i32;
    fn Process32NextW(h_snapshot: isize, lppe: *mut PROCESSENTRY32W) -> i32;
    fn OpenProcess(dw_desired_access: u32, b_inherit_handle: i32, dw_process_id: u32) -> isize;
    fn CloseHandle(h_object: isize) -> i32;
    fn SetProcessWorkingSetSize(h_process: isize, dw_minimum_working_set_size: usize, dw_maximum_working_set_size: usize) -> i32;
  }

  #[link(name = "psapi")]
  extern "system" {
    fn EmptyWorkingSet(h_process: isize) -> i32;
  }

  #[repr(C)]
  #[allow(non_snake_case)]
  struct PROCESSENTRY32W {
    dwSize: u32,
    cntUsage: u32,
    th32ProcessID: u32,
    th32DefaultHeapID: usize,
    th32ModuleID: u32,
    cntThreads: u32,
    th32ParentProcessID: u32,
    pcPriClassBase: i32,
    dwFlags: u32,
    szExeFile: [u16; 260],
  }

  const TH32CS_SNAPPROCESS: u32 = 0x00000002;
  const PROCESS_SET_QUOTA: u32 = 0x0100;
  const PROCESS_QUERY_INFORMATION: u32 = 0x0400;

  // 1. Clean current pid
  let h_proc = OpenProcess(PROCESS_SET_QUOTA | PROCESS_QUERY_INFORMATION, 0, pid);
  if h_proc != 0 {
    EmptyWorkingSet(h_proc);
    SetProcessWorkingSetSize(h_proc, usize::MAX, usize::MAX);
    CloseHandle(h_proc);
  }

  // 2. Scan snapshot for children
  let h_snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
  if h_snap != -1 {
    let mut entry = PROCESSENTRY32W {
      dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
      cntUsage: 0,
      th32ProcessID: 0,
      th32DefaultHeapID: 0,
      th32ModuleID: 0,
      cntThreads: 0,
      th32ParentProcessID: 0,
      pcPriClassBase: 0,
      dwFlags: 0,
      szExeFile: [0; 260],
    };

    if Process32FirstW(h_snap, &mut entry) != 0 {
      let mut children = Vec::new();
      loop {
        if entry.th32ParentProcessID == pid {
          children.push(entry.th32ProcessID);
        }
        if Process32NextW(h_snap, &mut entry) == 0 {
          break;
        }
      }
      CloseHandle(h_snap);

      // Clean children recursively
      for child_pid in children {
        clean_process_tree(child_pid);
      }
    } else {
      CloseHandle(h_snap);
    }
  }
}

#[tauri::command]
fn clean_app_ram() -> Result<(), String> {
  #[cfg(target_os = "windows")]
  unsafe {
    #[link(name = "kernel32")]
    extern "system" {
      fn GetCurrentProcessId() -> u32;
    }
    let pid = GetCurrentProcessId();
    clean_process_tree(pid);
  }
  Ok(())
}

#[tauri::command]
fn open_zalo() -> Result<(), String> {
  #[cfg(target_os = "windows")]
  {
    use std::process::Command;
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    let local_app_data = std::env::var("LOCALAPPDATA").unwrap_or_default();
    let user_profile = std::env::var("USERPROFILE").unwrap_or_default();
    let program_files = std::env::var("ProgramFiles").unwrap_or_default();

    let possible_paths = [
      std::path::PathBuf::from(&local_app_data).join("Programs").join("Zalo").join("Zalo.exe"),
      std::path::PathBuf::from(&user_profile).join("AppData").join("Local").join("Programs").join("Zalo").join("Zalo.exe"),
      std::path::PathBuf::from(&program_files).join("Zalo").join("Zalo.exe"),
    ];

    let mut launched = false;
    for path in possible_paths {
      if path.exists() {
        let _ = Command::new(&path)
          .creation_flags(CREATE_NO_WINDOW)
          .spawn();
        launched = true;
        break;
      }
    }

    if !launched {
      let _ = Command::new("cmd")
        .args(["/c", "start", "", "zalo:"])
        .creation_flags(CREATE_NO_WINDOW)
        .spawn();
    }
  }
  #[cfg(not(target_os = "windows"))]
  {
    use std::process::Command;
    let _ = Command::new("open").arg("zalo://").spawn();
  }
  Ok(())
}

#[tauri::command]
fn get_windows_printers() -> Result<Vec<PrinterInfo>, String> {
  #[cfg(target_os = "windows")]
  {
    use std::process::Command;
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    let output = Command::new("powershell")
      .args([
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; Get-CimInstance -ClassName Win32_Printer | Select-Object Name, Default, WorkOffline | ConvertTo-Json -Compress",
      ])
      .creation_flags(CREATE_NO_WINDOW)
      .output()
      .map_err(|e| format!("Không thể đọc danh sách máy in: {}", e))?;

    if !output.status.success() {
      let err = String::from_utf8_lossy(&output.stderr);
      return Err(format!("Lỗi lấy danh sách máy in: {}", err.trim()));
    }

    let raw = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if raw.is_empty() || raw == "null" {
      return Ok(vec![]);
    }

    let parsed: serde_json::Value =
      serde_json::from_str(&raw).map_err(|e| format!("Lỗi phân tích JSON máy in: {}", e))?;

    let items: Vec<serde_json::Value> = match parsed {
      serde_json::Value::Array(arr) => arr,
      obj @ serde_json::Value::Object(_) => vec![obj],
      _ => vec![],
    };

    let mut printers: Vec<PrinterInfo> = items
      .into_iter()
      .filter_map(|item| {
        let name = item.get("Name")?.as_str()?.trim().to_string();
        if name.is_empty() {
          return None;
        }
        let is_default = item.get("Default").and_then(|v| v.as_bool()).unwrap_or(false);
        let is_offline = item.get("WorkOffline").and_then(|v| v.as_bool()).unwrap_or(false);
        Some(PrinterInfo {
          name,
          is_default,
          is_offline,
        })
      })
      .collect();

    printers.sort_by(|a, b| b.is_default.cmp(&a.is_default).then_with(|| a.name.cmp(&b.name)));
    return Ok(printers);
  }
  #[cfg(not(target_os = "windows"))]
  {
    Ok(vec![])
  }
}

#[tauri::command]
fn get_printer_paper_sizes(printer_name: Option<String>) -> Result<PrinterPapersResponse, String> {
  #[cfg(target_os = "windows")]
  {
    use std::process::Command;
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    let target_name = printer_name.unwrap_or_default().trim().to_string();
    let escaped_name = target_name.replace('\'', "''");

    let ps_script = format!(
      concat!(
        "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ",
        "Add-Type -AssemblyName System.Drawing; ",
        "$ps = New-Object System.Drawing.Printing.PrinterSettings; ",
        "if ('{name}' -ne '') {{ $ps.PrinterName = '{name}'; }} ",
        "$def = $ps.DefaultPageSettings.PaperSize; ",
        "$defName = if ($def) {{ $def.PaperName }} else {{ '' }}; ",
        "$defW = if ($def) {{ [math]::Round($def.Width * 0.254, 1) }} else {{ 210.0 }}; ",
        "$defH = if ($def) {{ [math]::Round($def.Height * 0.254, 1) }} else {{ 297.0 }}; ",
        "$seen = @{{}}; ",
        "$list = @(); ",
        "foreach ($p in $ps.PaperSizes) {{ ",
        "  $pn = $p.PaperName; ",
        "  if ([string]::IsNullOrWhiteSpace($pn)) {{ continue }} ",
        "  $w = [math]::Round($p.Width * 0.254, 1); ",
        "  $h = [math]::Round($p.Height * 0.254, 1); ",
        "  if ($w -le 0 -or $h -le 0) {{ continue }} ",
        "  $key = ($pn + '|' + $w + 'x' + $h); ",
        "  if (-not $seen.ContainsKey($key)) {{ ",
        "    $seen[$key] = $true; ",
        "    $list += [PSCustomObject]@{{ name = $pn; width_mm = $w; height_mm = $h; is_default = ($pn -eq $defName) }}; ",
        "  }} ",
        "}} ",
        "[PSCustomObject]@{{ printer_name = $ps.PrinterName; default_paper_name = $defName; default_width_mm = $defW; default_height_mm = $defH; papers = $list }} | ConvertTo-Json -Depth 4 -Compress"
      ),
      name = escaped_name
    );

    let output = Command::new("powershell")
      .args(["-NoProfile", "-NonInteractive", "-Command", &ps_script])
      .creation_flags(CREATE_NO_WINDOW)
      .output()
      .map_err(|e| format!("Không thể đọc khổ giấy máy in: {}", e))?;

    if !output.status.success() {
      let err = String::from_utf8_lossy(&output.stderr);
      return Err(format!("Lỗi đọc khổ giấy máy in: {}", err.trim()));
    }

    let raw = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if raw.is_empty() || raw == "null" {
      return Ok(PrinterPapersResponse {
        printer_name: target_name,
        default_paper_name: String::new(),
        default_width_mm: 210.0,
        default_height_mm: 297.0,
        papers: vec![],
      });
    }

    let v: serde_json::Value =
      serde_json::from_str(&raw).map_err(|e| format!("Lỗi phân tích JSON khổ giấy: {}", e))?;

    let resolved_printer = v
      .get("printer_name")
      .and_then(|x| x.as_str())
      .unwrap_or(&target_name)
      .to_string();
    let default_paper_name = v
      .get("default_paper_name")
      .and_then(|x| x.as_str())
      .unwrap_or("")
      .to_string();
    let default_width_mm = v
      .get("default_width_mm")
      .and_then(|x| x.as_f64())
      .unwrap_or(210.0);
    let default_height_mm = v
      .get("default_height_mm")
      .and_then(|x| x.as_f64())
      .unwrap_or(297.0);

    let paper_items: Vec<serde_json::Value> = match v.get("papers") {
      Some(serde_json::Value::Array(arr)) => arr.clone(),
      Some(obj @ serde_json::Value::Object(_)) => vec![obj.clone()],
      _ => vec![],
    };

    let mut papers: Vec<PaperSizeInfo> = paper_items
      .into_iter()
      .filter_map(|item| {
        let name = item.get("name")?.as_str()?.trim().to_string();
        let width_mm = item.get("width_mm")?.as_f64()?;
        let height_mm = item.get("height_mm")?.as_f64()?;
        let is_default = item
          .get("is_default")
          .and_then(|b| b.as_bool())
          .unwrap_or(false);
        if name.is_empty() || width_mm <= 0.0 || height_mm <= 0.0 {
          return None;
        }
        Some(PaperSizeInfo {
          name,
          width_mm,
          height_mm,
          is_default,
        })
      })
      .collect();

    // Ensure default paper is included at top if it wasn't in the list
    if !default_paper_name.is_empty()
      && !papers.iter().any(|p| p.name == default_paper_name)
      && default_width_mm > 0.0
      && default_height_mm > 0.0
    {
      papers.insert(
        0,
        PaperSizeInfo {
          name: default_paper_name.clone(),
          width_mm: default_width_mm,
          height_mm: default_height_mm,
          is_default: true,
        },
      );
    }

    return Ok(PrinterPapersResponse {
      printer_name: resolved_printer,
      default_paper_name,
      default_width_mm,
      default_height_mm,
      papers,
    });
  }
  #[cfg(not(target_os = "windows"))]
  {
    let _ = printer_name;
    Ok(PrinterPapersResponse {
      printer_name: String::new(),
      default_paper_name: String::new(),
      default_width_mm: 210.0,
      default_height_mm: 297.0,
      papers: vec![],
    })
  }
}

#[tauri::command]
async fn render_webview_print_preview_pdf(
  window: tauri::WebviewWindow,
  options: SilentPrintOptions,
) -> Result<Vec<u8>, String> {
  #[cfg(target_os = "windows")]
  {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
      ICoreWebView2Environment6, ICoreWebView2PrintSettings, ICoreWebView2_7,
      COREWEBVIEW2_PRINT_ORIENTATION_LANDSCAPE, COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT,
    };
    use webview2_com::PrintToPdfCompletedHandler;
    use windows_core::{Interface, HSTRING};

    let tmp_path = std::env::temp_dir().join(format!(
      "lyang_print_preview_{}.pdf",
      std::process::id()
    ));
    let tmp_path_str = tmp_path.to_string_lossy().to_string();

    let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
    let tx_cell = std::sync::Arc::new(Mutex::new(Some(tx)));
    let tx_err = tx_cell.clone();

    let res = window.with_webview(move |webview| {
      let send_result = |r: Result<(), String>| {
        if let Ok(mut guard) = tx_cell.lock() {
          if let Some(sender) = guard.take() {
            let _ = sender.send(r);
          }
        }
      };

      unsafe {
        let core = match webview.controller().CoreWebView2() {
          Ok(c) => c,
          Err(e) => return send_result(Err(format!("CoreWebView2 error: {}", e))),
        };
        let webview7: ICoreWebView2_7 = match core.cast() {
          Ok(w) => w,
          Err(e) => return send_result(Err(format!("WebView2 PrintToPdf không hỗ trợ: {}", e))),
        };
        let env6: ICoreWebView2Environment6 = match webview.environment().cast() {
          Ok(e6) => e6,
          Err(e) => return send_result(Err(format!("WebView2 Environment6 error: {}", e))),
        };
        let settings: ICoreWebView2PrintSettings = match env6.CreatePrintSettings() {
          Ok(s) => s,
          Err(e) => return send_result(Err(format!("CreatePrintSettings error: {}", e))),
        };

        let _ = settings.SetShouldPrintBackgrounds(options.should_print_backgrounds.unwrap_or(true));
        let _ = settings.SetShouldPrintHeaderAndFooter(false);
        let _ = settings.SetOrientation(if options.landscape.unwrap_or(false) {
          COREWEBVIEW2_PRINT_ORIENTATION_LANDSCAPE
        } else {
          COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT
        });

        if let Some(scale) = options.scale_factor {
          let _ = settings.SetScaleFactor(scale.clamp(0.1, 2.0));
        }

        let _ = settings.SetMarginTop(0.0);
        let _ = settings.SetMarginBottom(0.0);
        let _ = settings.SetMarginLeft(0.0);
        let _ = settings.SetMarginRight(0.0);

        if let Some(w_mm) = options.page_width_mm {
          if w_mm > 10.0 {
            let _ = settings.SetPageWidth(w_mm / 25.4);
          }
        }
        if let Some(h_mm) = options.page_height_mm {
          if h_mm > 10.0 {
            let _ = settings.SetPageHeight(h_mm / 25.4);
          }
        }

        let tx_cb = tx_cell.clone();
        let handler = PrintToPdfCompletedHandler::create(Box::new(move |hr, is_successful| {
          let result = match hr {
            Ok(()) if is_successful => Ok(()),
            Ok(()) => Err("Không thể tạo bản xem trước PDF".to_string()),
            Err(e) => Err(format!("PrintToPdf error: {}", e)),
          };
          if let Ok(mut guard) = tx_cb.lock() {
            if let Some(sender) = guard.take() {
              let _ = sender.send(result);
            }
          }
          Ok(())
        }));

        let h_path = HSTRING::from(&tmp_path_str);
        if let Err(e) = webview7.PrintToPdf(&h_path, &settings, &handler) {
          send_result(Err(format!("Không thể tạo bản xem trước PDF: {}", e)));
        }
      }
    });

    if let Err(e) = res {
      if let Ok(mut guard) = tx_err.lock() {
        if let Some(sender) = guard.take() {
          let _ = sender.send(Err(format!("with_webview error: {}", e)));
        }
      }
    }

    tauri::async_runtime::spawn_blocking(move || {
      rx.recv()
        .map_err(|_| "Kênh phản hồi PrintToPdf bị đóng".to_string())??;
      let bytes = std::fs::read(&tmp_path)
        .map_err(|e| format!("Không đọc được file PDF tạm: {}", e))?;
      let _ = std::fs::remove_file(&tmp_path);
      Ok::<Vec<u8>, String>(bytes)
    })
    .await
    .map_err(|e| format!("Lỗi tác vụ PrintToPdf: {}", e))?
  }
  #[cfg(not(target_os = "windows"))]
  {
    let _ = (window, options);
    Err("PrintToPdf preview chỉ hỗ trợ trên Windows WebView2".to_string())
  }
}

#[tauri::command]
async fn print_webview_silent(
  window: tauri::WebviewWindow,
  options: SilentPrintOptions,
) -> Result<(), String> {
  #[cfg(target_os = "windows")]
  {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
      ICoreWebView2Environment6, ICoreWebView2PrintSettings, ICoreWebView2PrintSettings2,
      ICoreWebView2_16, COREWEBVIEW2_PRINT_COLOR_MODE_COLOR,
      COREWEBVIEW2_PRINT_COLOR_MODE_GRAYSCALE, COREWEBVIEW2_PRINT_ORIENTATION_LANDSCAPE,
      COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT, COREWEBVIEW2_PRINT_STATUS_PRINTER_UNAVAILABLE,
      COREWEBVIEW2_PRINT_STATUS_SUCCEEDED,
    };
    use webview2_com::PrintCompletedHandler;
    use windows_core::{Interface, HSTRING};

    let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
    let tx_cell = std::sync::Arc::new(Mutex::new(Some(tx)));
    let tx_err = tx_cell.clone();

    let res = window.with_webview(move |webview| {
      let send_result = |r: Result<(), String>| {
        if let Ok(mut guard) = tx_cell.lock() {
          if let Some(sender) = guard.take() {
            let _ = sender.send(r);
          }
        }
      };

      unsafe {
        let core = match webview.controller().CoreWebView2() {
          Ok(c) => c,
          Err(e) => return send_result(Err(format!("CoreWebView2 error: {}", e))),
        };
        let webview16: ICoreWebView2_16 = match core.cast() {
          Ok(w) => w,
          Err(e) => return send_result(Err(format!("WebView2 Print API không hỗ trợ: {}", e))),
        };
        let env6: ICoreWebView2Environment6 = match webview.environment().cast() {
          Ok(e6) => e6,
          Err(e) => return send_result(Err(format!("WebView2 Environment6 error: {}", e))),
        };
        let settings: ICoreWebView2PrintSettings = match env6.CreatePrintSettings() {
          Ok(s) => s,
          Err(e) => return send_result(Err(format!("CreatePrintSettings error: {}", e))),
        };

        let _ = settings.SetShouldPrintBackgrounds(options.should_print_backgrounds.unwrap_or(true));
        let _ = settings.SetShouldPrintHeaderAndFooter(false);
        let _ = settings.SetOrientation(if options.landscape.unwrap_or(false) {
          COREWEBVIEW2_PRINT_ORIENTATION_LANDSCAPE
        } else {
          COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT
        });

        if let Some(scale) = options.scale_factor {
          let clamped = scale.clamp(0.1, 2.0);
          let _ = settings.SetScaleFactor(clamped);
        }

        // Zero margins so CSS @page / PrintTemplate controls exact layout
        let _ = settings.SetMarginTop(0.0);
        let _ = settings.SetMarginBottom(0.0);
        let _ = settings.SetMarginLeft(0.0);
        let _ = settings.SetMarginRight(0.0);

        if let Some(w_mm) = options.page_width_mm {
          if w_mm > 10.0 {
            let _ = settings.SetPageWidth(w_mm / 25.4);
          }
        }
        if let Some(h_mm) = options.page_height_mm {
          if h_mm > 10.0 {
            let _ = settings.SetPageHeight(h_mm / 25.4);
          }
        }

        if let Ok(settings2) = settings.cast::<ICoreWebView2PrintSettings2>() {
          if let Some(ref printer_name) = options.printer_name {
            let trimmed = printer_name.trim();
            if !trimmed.is_empty() {
              let h_name = HSTRING::from(trimmed);
              let _ = settings2.SetPrinterName(&h_name);
            }
          }
          if let Some(copies) = options.copies {
            let _ = settings2.SetCopies(copies.clamp(1, 99));
          }
          if let Some(ref color_mode) = options.color_mode {
            let mode = if color_mode.eq_ignore_ascii_case("grayscale") {
              COREWEBVIEW2_PRINT_COLOR_MODE_GRAYSCALE
            } else {
              COREWEBVIEW2_PRINT_COLOR_MODE_COLOR
            };
            let _ = settings2.SetColorMode(mode);
          }
        }

        let tx_cb = tx_cell.clone();
        let handler = PrintCompletedHandler::create(Box::new(move |hr, status| {
          let result = match hr {
            Ok(()) => {
              if status == COREWEBVIEW2_PRINT_STATUS_SUCCEEDED {
                Ok(())
              } else if status == COREWEBVIEW2_PRINT_STATUS_PRINTER_UNAVAILABLE {
                Err("Máy in không sẵn sàng hoặc đang ngoại tuyến.".to_string())
              } else {
                Err(format!("In thất bại (mã trạng thái: {:?})", status))
              }
            }
            Err(e) => Err(format!("Lỗi trình in WebView2: {}", e)),
          };
          if let Ok(mut guard) = tx_cb.lock() {
            if let Some(sender) = guard.take() {
              let _ = sender.send(result);
            }
          }
          Ok(())
        }));

        if let Err(e) = webview16.Print(&settings, &handler) {
          send_result(Err(format!("Không thể gửi lệnh in: {}", e)));
        }
      }
    });

    if let Err(e) = res {
      if let Ok(mut guard) = tx_err.lock() {
        if let Some(sender) = guard.take() {
          let _ = sender.send(Err(format!("with_webview error: {}", e)));
        }
      }
    }

    tauri::async_runtime::spawn_blocking(move || {
      rx.recv()
        .map_err(|_| "Kênh phản hồi in bị đóng bất ngờ".to_string())?
    })
    .await
    .map_err(|e| format!("Lỗi tác vụ in: {}", e))?
  }
  #[cfg(not(target_os = "windows"))]
  {
    let _ = (window, options);
    Err("Silent print chỉ hỗ trợ trên Windows WebView2".to_string())
  }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_shell::init())
    .plugin(tauri_plugin_http::init())
    .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, Some(vec![])))
    .invoke_handler(tauri::generate_handler![
      set_window_colors,
      clean_app_ram,
      open_devtools,
      open_zalo,
      get_windows_printers,
      get_printer_paper_sizes,
      render_webview_print_preview_pdf,
      print_webview_silent
    ])
    .setup(|app| {
      // Manage state for sidecar process
      app.manage(SidecarState(Mutex::new(None)));

      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }

      // Spawn sidecar backend
      let app_handle = app.handle();
      match app_handle.shell().sidecar("lyang-backend") {
        Ok(sidecar) => {
          let sidecar = sidecar
            .args(["--tauri", "--port", "3579", "--db", "easypos.db"])
            .env("LYANG_PORT", "3579")
            .env("LYANG_DB", "easypos.db");

          match sidecar.spawn() {
            Ok((mut rx, child)) => {
              // Store the child handle to clean up on exit
              let app_clone = app.handle().clone();
              if let Some(state) = app_clone.try_state::<SidecarState>() {
                if let Ok(mut guard) = state.0.lock() {
                  *guard = Some(child);
                }
              }

              tauri::async_runtime::spawn(async move {
                while let Some(event) = rx.recv().await {
                  match event {
                    tauri_plugin_shell::process::CommandEvent::Stdout(line) => {
                      if let Ok(s) = std::str::from_utf8(&line) {
                        println!("[Backend Output]: {}", s.trim_end());
                      }
                    }
                    tauri_plugin_shell::process::CommandEvent::Stderr(line) => {
                      if let Ok(s) = std::str::from_utf8(&line) {
                        eprintln!("[Backend Error]: {}", s.trim_end());
                      }
                    }
                    _ => {}
                  }
                }
              });
            }
            Err(e) => {
              eprintln!("Failed to spawn lyang-backend sidecar: {}", e);
            }
          }
        }
        Err(e) => {
          eprintln!("Failed to locate lyang-backend sidecar: {}", e);
        }
      }

      Ok(())
    })
    .build(tauri::generate_context!())
    .expect("error while building tauri application")
    .run(|app_handle, event| {
      if let tauri::RunEvent::Exit = event {
        if let Some(state) = app_handle.try_state::<SidecarState>() {
          if let Ok(mut guard) = state.0.lock() {
            if let Some(child) = guard.take() {
              let _ = child.kill();
              println!("Successfully killed lyang-backend sidecar process on exit.");
            }
          }
        }
      }
    });
}
