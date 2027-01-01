import React, { useState, useEffect, useMemo } from 'react';
import {
    Landmark,
    FileSpreadsheet,
    Upload,
    CheckCircle,
    CheckCircle2,
    AlertCircle,
    Package,
    ArrowRight,
    Search,
    RefreshCw,
    Save,
    X,
    Columns,
    AlertTriangle,
    Database,
    Tag,
    Calculator,
    CornerDownRight,
    ArrowUpDown,
    ChevronDown,
    Check,
    Scale,
    Layers,
    Filter,
    HelpCircle,
    ArrowLeft,
    TrendingUp,
    TrendingDown,
    Eye,
    Sparkles,
    Receipt,
    BookOpen,
    Lightbulb,
    Info,
    Cloud,
    Settings
} from 'lucide-react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import * as XLSX from 'xlsx';
import QuickAuditPopout from '../../components/modals/QuickAuditPopout';
import MisaSyncModal from '../../components/modals/MisaSyncModal';
import { executeMisaAccountingSync } from '../../lib/misaSync';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '../../lib/utils';
import SearchableSelect from '../../components/forms/SearchableSelect';
import { createPortal } from 'react-dom';
import DailyInvoiceTracker from './DailyInvoiceTracker';
import { useCardGlassStyle, useGlassTheme } from '../../utils/cardGlassStyle';

export default function AccountingInventory() {
    const isGlassTheme = useGlassTheme();
    const cardGlassStyle = useCardGlassStyle({ opacityScale: 1.15, includeGlow: false });
    const [view, setView] = useState(() => localStorage.getItem('accounting_inventory_view') || 'list'); // 'list', 'import', or 'invoices'
    const [step, setStep] = useState(1); // 1: Upload, 2: Mapping, 3: Pre-check & Preview
    const [products, setProducts] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [showDiscrepancyOnly, setShowDiscrepancyOnly] = useState(() => localStorage.getItem('accounting_inventory_discrepancy') === 'true');
    const [showOnlyCoded, setShowOnlyCoded] = useState(() => localStorage.getItem('accounting_inventory_coded') === 'true');
    const [showGuideModal, setShowGuideModal] = useState(false);
    const [showMisaModal, setShowMisaModal] = useState(false);
    const [misaMeta, setMisaMeta] = useState(null);

    // Pagination Dashboard
    const [currentPage, setCurrentPage] = useState(() => {
        const p = parseInt(localStorage.getItem('accounting_inventory_page') || '1', 10);
        return isNaN(p) || p < 1 ? 1 : p;
    });
    const [itemsPerPage, setItemsPerPage] = useState(() => {
        const pp = parseInt(localStorage.getItem('accounting_inventory_per_page') || '20', 10);
        return isNaN(pp) || pp < 1 ? 20 : pp;
    });

    // Save states to localStorage
    useEffect(() => {
        if (view) localStorage.setItem('accounting_inventory_view', view);
    }, [view]);

    useEffect(() => {
        localStorage.setItem('accounting_inventory_discrepancy', String(showDiscrepancyOnly));
    }, [showDiscrepancyOnly]);

    useEffect(() => {
        localStorage.setItem('accounting_inventory_coded', String(showOnlyCoded));
    }, [showOnlyCoded]);

    useEffect(() => {
        localStorage.setItem('accounting_inventory_page', String(currentPage));
    }, [currentPage]);

    useEffect(() => {
        localStorage.setItem('accounting_inventory_per_page', String(itemsPerPage));
    }, [itemsPerPage]);

    // Sorting Dashboard
    const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

    // Import State
    const [rawMatrix, setRawMatrix] = useState([]);
    const [headerRowIndex, setHeaderRowIndex] = useState(0);
    const [headerMode, setHeaderMode] = useState('merged_two_rows'); // 'single' or 'merged_two_rows'
    const [showSheetPreview, setShowSheetPreview] = useState(false);
    const [fileData, setFileData] = useState([]);
    const [headers, setHeaders] = useState([]);
    const [uploadedFileName, setUploadedFileName] = useState('');
    const [mapping, setMapping] = useState({ code: '', name: '', stock: '', price: '', unit: '' });
    const [calcPriceFromTotal, setCalcPriceFromTotal] = useState(true);
    const [analyzing, setAnalyzing] = useState(false);
    const [updating, setUpdating] = useState(false);
    const [isUpdateSuccess, setIsUpdateSuccess] = useState(false);
    const [matchedData, setMatchedData] = useState([]);
    const [importSearch, setImportSearch] = useState('');
    const [importFilter, setImportFilter] = useState('all'); // all, unmatched, matched, discrepancy, perfect
    const [importShowOnlyCoded, setImportShowOnlyCoded] = useState(false);
    const [importSort, setImportSort] = useState({ key: null, direction: 'asc' });
    const [importPage, setImportPage] = useState(1);
    const [importItemsPerPage, setImportItemsPerPage] = useState(20);

    // Manual Matching Modal
    const [showMatchModal, setShowMatchModal] = useState(false);
    const [selectedMatchDataId, setSelectedMatchDataId] = useState(null);

    // Quick Audit state
    const [isAuditOpen, setIsAuditOpen] = useState(false);
    const [auditProduct, setAuditProduct] = useState(null);
    const [auditCoords, setAuditCoords] = useState(null);
    const queryClient = useQueryClient();

    // Lock body scroll when modal is open
    useEffect(() => {
        if (showMatchModal) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => { document.body.style.overflow = 'unset'; };
    }, [showMatchModal]);

    // Fetch all products for matching
    useEffect(() => {
        fetchProducts();
    }, []);

    const fetchProducts = async () => {
        try {
            const res = await axios.get('/api/products?limit=10000');
            const list = res.data.items || res.data || [];
            setProducts(list);
        } catch (error) {
            console.error("Error fetching products:", error);
            toast.error("Không thể tải danh mục sản phẩm");
        }
    };

    const applyHeaderRow = (matrix, rowIdx, mode = headerMode) => {
        if (!matrix || matrix.length <= rowIdx) return;
        setHeaderRowIndex(rowIdx);
        setHeaderMode(mode);

        let head = [];
        let dataStartIndex = rowIdx + 1;

        if (mode === 'merged_two_rows' && rowIdx + 1 < matrix.length) {
            dataStartIndex = rowIdx + 2;
            const rowA = matrix[rowIdx] || [];
            const rowB = matrix[rowIdx + 1] || [];
            const colCount = Math.max(rowA.length, rowB.length);
            let currentParent = '';

            for (let col = 0; col < colCount; col++) {
                const topVal = (rowA[col] !== undefined && rowA[col] !== null) ? rowA[col].toString().trim() : '';
                const subVal = (rowB[col] !== undefined && rowB[col] !== null) ? rowB[col].toString().trim() : '';

                if (topVal) {
                    currentParent = topVal;
                }

                let combinedName = '';
                if (topVal && !subVal) {
                    combinedName = topVal;
                } else if (!topVal && subVal) {
                    combinedName = currentParent ? `${currentParent} - ${subVal}` : subVal;
                } else if (topVal && subVal) {
                    combinedName = (topVal === subVal) ? topVal : `${topVal} - ${subVal}`;
                } else {
                    combinedName = currentParent ? `${currentParent} - Cột_${col + 1}` : `Cột_${col + 1}`;
                }
                head.push(combinedName);
            }
        } else {
            const rawHead = matrix[rowIdx] || [];
            head = rawHead.map((h, i) => {
                return (h !== undefined && h !== null && h !== '') ? h.toString().trim() : `Cột_${i + 1}`;
            });
        }

        setHeaders(head);

        const totalKeywords = ['tổng cộng', 'tổng số', 'tổng:', 'cộng:', 'cộng', 'grand total', 'total'];
        const dataRows = matrix.slice(dataStartIndex).map((rowArr) => {
            const obj = {};
            head.forEach((h, colIdx) => {
                obj[h] = rowArr[colIdx] !== undefined && rowArr[colIdx] !== null ? rowArr[colIdx] : '';
            });
            return obj;
        }).filter(rowObj => {
            const values = Object.values(rowObj).filter(val => val !== '' && val !== null && val !== undefined);
            if (values.length === 0) return false;

            // Check if any cell matches a total/summary row keyword
            const isTotalRow = values.some(val => {
                const text = val.toString().toLowerCase().trim().normalize('NFC');
                return text === 'tổng cộng' || text === 'cộng' || text === 'tổng' || text === 'total' || text === 'grand total' ||
                    totalKeywords.some(k => text === k || text.startsWith(k + ' ') || text.startsWith(k + ':'));
            });

            return !isTotalRow;
        });

        setFileData(dataRows);

        // Smart mapping suggestion with comprehensive pattern detection
        const suggest = { code: '', name: '', stock: '', price: '', unit: '' };

        // 1. Stock: Prioritize finding "Cuối kỳ - Số lượng" or "Tồn cuối"
        head.forEach(h => {
            const norm = h.toLowerCase().trim();
            if (!suggest.stock && (norm.includes('cuối kỳ') && (norm.includes('số lượng') || norm.includes('sl') || norm.includes('tồn')))) {
                suggest.stock = h;
            }
        });

        // 2. Fallback standard detections for all fields
        head.forEach(h => {
            const norm = h.toLowerCase().trim();
            // Code (Mã hàng / Mã SP / Mã vật tư / Mã hàng hóa / SKU / Code...)
            if (!suggest.code && (
                norm === 'mã hàng' || norm === 'mã sp' || norm === 'mã sản phẩm' || norm === 'mã' || norm === 'code' || norm === 'sku' ||
                norm === 'mã vật tư' || norm === 'mã vt' || norm === 'mã hàng hóa' || norm === 'mã hh' || norm === 'mã nvl' ||
                norm.includes('mã hàng') || norm.includes('mã sp') || norm.includes('mã vật tư') || norm.includes('mã vt') ||
                norm.includes('mã hàng hóa') || norm.includes('mã hh') || norm.includes('mã sản phẩm') || norm.includes('mã đối tượng') ||
                norm.includes('item code') || norm.includes('product code') || norm.includes('sku') || norm.includes('mã code')
            )) {
                suggest.code = h;
            }
            // Name
            if (!suggest.name && (norm === 'tên sản phẩm' || norm === 'tên hàng' || norm === 'tên hàng hóa' || norm === 'tên vật tư' || norm === 'tên vt' || norm === 'tên sp' || norm === 'name' || norm === 'sản phẩm' || norm.includes('tên hàng') || norm.includes('tên sp') || norm.includes('tên sản phẩm') || norm.includes('tên vật tư') || norm.includes('tên hàng hóa'))) {
                suggest.name = h;
            }
            // Stock fallback
            if (!suggest.stock && (norm === 'tồn kế toán' || norm === 'tồn sổ sách' || norm === 'tồn kho (đơn vị chính)' || norm === 'tồn kho' || norm === 'tồn' || norm === 'số lượng tồn' || norm === 'sl tồn' || norm === 'tồn cuối' || norm === 'sl cuối kỳ' || norm === 'stock' || norm.includes('tồn cuối') || norm.includes('tồn kho') || norm.includes('số lượng'))) {
                suggest.stock = h;
            }
            // Unit
            if (!suggest.unit && (norm === 'đơn vị' || norm === 'đvt' || norm === 'đơn vị tính' || norm === 'unit' || norm.includes('đvt') || norm.includes('đơn vị'))) {
                suggest.unit = h;
            }
        });

        // 3. Broadest fallbacks
        if (!suggest.code) {
            head.forEach(h => {
                const norm = h.toLowerCase();
                if (norm.includes('mã') || norm.includes('code') || norm.includes('sku')) suggest.code = h;
            });
        }
        if (!suggest.name) {
            head.forEach(h => {
                const norm = h.toLowerCase();
                if (norm.includes('tên') || norm.includes('name')) suggest.name = h;
            });
        }
        if (!suggest.stock) {
            head.forEach(h => {
                const norm = h.toLowerCase();
                if (norm.includes('tồn') || norm.includes('kho') || norm.includes('sl') || norm.includes('số lượng') || norm.includes('stock')) suggest.stock = h;
            });
        }

        setMapping(suggest);
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploadedFileName(file.name);
        setAnalyzing(true);
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const bstr = evt.target.result;
                const wb = XLSX.read(bstr, { type: 'binary' });
                const wsname = wb.SheetNames[0];
                const ws = wb.Sheets[wsname];
                const data = XLSX.utils.sheet_to_json(ws, { header: 1 });

                if (data.length < 2) {
                    toast.error("File Excel không có dữ liệu!");
                    setAnalyzing(false);
                    return;
                }

                setRawMatrix(data);

                // Auto-detect best candidate header row and mode within first 15 rows
                let bestRowIdx = 0;
                let maxScore = -1;
                let detectedMode = 'single';
                const groupKeywords = ['đầu kỳ', 'nhập kho', 'xuất kho', 'cuối kỳ', 'tồn đầu', 'tồn cuối', 'trong kỳ'];
                const keywords = ['mã', 'tên', 'tồn', 'kho', 'đvt', 'đơn vị', 'đơn giá', 'giá', 'số lượng', 'sl', 'stt', 'code', 'name', 'stock', 'price', 'unit', 'thành tiền', 'giá trị'];

                for (let r = 0; r < Math.min(15, data.length); r++) {
                    const row = data[r];
                    if (!Array.isArray(row)) continue;
                    const nonEmptyCells = row.filter(cell => cell !== undefined && cell !== null && cell.toString().trim() !== '');
                    if (nonEmptyCells.length < 2) continue;

                    let score = nonEmptyCells.length;
                    let hasGroupKeywords = false;

                    nonEmptyCells.forEach(cell => {
                        const text = cell.toString().toLowerCase().trim();
                        if (groupKeywords.some(k => text.includes(k))) {
                            hasGroupKeywords = true;
                            score += 10;
                        }
                        if (keywords.some(k => text.includes(k))) {
                            score += 5;
                        }
                    });

                    // Check if next row has subheaders like "Số lượng", "Giá trị"
                    if (r + 1 < data.length && Array.isArray(data[r + 1])) {
                        const nextRowText = data[r + 1].map(c => (c || '').toString().toLowerCase()).join(' ');
                        if (nextRowText.includes('số lượng') || nextRowText.includes('giá trị') || nextRowText.includes('thành tiền') || hasGroupKeywords) {
                            score += 15;
                            hasGroupKeywords = true;
                        }
                    }

                    if (score > maxScore) {
                        maxScore = score;
                        bestRowIdx = r;
                        detectedMode = hasGroupKeywords ? 'merged_two_rows' : 'single';
                    }
                }

                applyHeaderRow(data, bestRowIdx, detectedMode);
                setStep(2);
            } catch (err) {
                console.error(err);
                toast.error("Lỗi khi đọc file Excel!");
            } finally {
                setAnalyzing(false);
            }
        };
        reader.readAsBinaryString(file);
    };

    const startMatching = () => {
        if (!mapping.code && !mapping.name) {
            toast.error("Vui lòng chọn ít nhất cột Mã hàng hoặc Tên sản phẩm!");
            return;
        }
        if (!mapping.stock) {
            toast.error("Vui lòng chọn cột Tồn kho / Số lượng!");
            return;
        }

        const result = fileData.map((row, idx) => {
            const rawCode = mapping.code ? (row[mapping.code] !== undefined && row[mapping.code] !== null ? row[mapping.code].toString().trim() : '') : '';
            const rawName = mapping.name ? (row[mapping.name] !== undefined && row[mapping.name] !== null ? row[mapping.name].toString().trim() : '') : '';
            const excelStock = parseFloat(row[mapping.stock]) || 0;
            const rawPriceVal = mapping.price ? (parseFloat(row[mapping.price]) || 0) : 0;
            const excelUnit = mapping.unit ? (row[mapping.unit] !== undefined && row[mapping.unit] !== null ? row[mapping.unit].toString().trim() : '') : '';

            // Calculate accounting unit price
            let excelPrice = 0;
            if (calcPriceFromTotal) {
                excelPrice = (excelStock !== 0) ? Math.round(rawPriceVal / excelStock) : 0;
            } else {
                excelPrice = Math.round(rawPriceVal);
            }

            const cleanStr = (s) => (s || '').replace(/[\u200B-\u200D\uFEFF]/g, '').trim().toLowerCase().normalize('NFC');
            const normCode = cleanStr(rawCode);
            const normName = cleanStr(rawName);

            // Skip total rows
            if (normCode === 'tổng cộng' || normName === 'tổng cộng' || normCode === 'cộng' || normName === 'cộng' || normCode.startsWith('tổng cộng') || normName.startsWith('tổng cộng')) {
                return null;
            }

            // Intelligent 5-stage matching
            let matched = null;
            // Stage 1: Exact code match
            if (normCode) {
                matched = products.find(p => cleanStr(p.code) === normCode);
            }
            // Stage 2: Exact name match
            if (!matched && normName) {
                matched = products.find(p => cleanStr(p.name) === normName);
            }
            // Stage 3: Match Excel code with product name
            if (!matched && normCode) {
                matched = products.find(p => cleanStr(p.name) === normCode);
            }
            // Stage 4: Match Excel name with product code
            if (!matched && normName) {
                matched = products.find(p => cleanStr(p.code) === normName);
            }
            // Stage 5: Match alias
            if (!matched && (normCode || normName)) {
                matched = products.find(p => {
                    const normAlias = cleanStr(p.alias);
                    return normAlias && (normAlias === normCode || normAlias === normName);
                });
            }

            return {
                id: idx,
                excelCode: rawCode || (matched ? matched.code : '') || `SP_${idx + 1}`,
                excelName: rawName || rawCode,
                excelStock,
                excelPrice,
                excelUnit,
                excelRow: row,
                matchedProduct: matched || null,
                status: matched ? 'matched' : 'unmatched'
            };
        }).filter(Boolean);

        setMatchedData(result);
        setStep(3);
        setImportPage(1);
        setIsUpdateSuccess(false);
    };

    const startMatchingFromMisa = async (misaItems, meta = {}) => {
        if (!misaItems || misaItems.length === 0) {
            toast.error("Không có dữ liệu tồn kho từ MISA để đối soát!");
            return;
        }

        setMisaMeta(meta);

        const cleanStr = (s) => (s || '').replace(/[\u200B-\u200D\uFEFF]/g, '').trim().toLowerCase().normalize('NFC');

        const result = misaItems.map((item, idx) => {
            const rawCode = item.code || '';
            const rawName = item.name || '';
            const excelStock = Number(item.stock) || 0;
            const excelPrice = Math.round(Number(item.price) || 0);
            const excelUnit = item.unit || '';

            const normCode = cleanStr(rawCode);
            const normName = cleanStr(rawName);

            // Skip total rows
            if (normCode === 'tổng cộng' || normName === 'tổng cộng' || normCode === 'cộng' || normName === 'cộng' || normCode.startsWith('tổng cộng') || normName.startsWith('tổng cộng')) {
                return null;
            }

            // Intelligent 5-stage matching
            let matched = null;
            // Stage 1: Exact code match
            if (normCode) {
                matched = products.find(p => cleanStr(p.code) === normCode);
            }
            // Stage 2: Exact name match
            if (!matched && normName) {
                matched = products.find(p => cleanStr(p.name) === normName);
            }
            // Stage 3: Match MISA code with POS product name
            if (!matched && normCode) {
                matched = products.find(p => cleanStr(p.name) === normCode);
            }
            // Stage 4: Match MISA name with POS product code
            if (!matched && normName) {
                matched = products.find(p => cleanStr(p.code) === normName);
            }
            // Stage 5: Match alias
            if (!matched && (normCode || normName)) {
                matched = products.find(p => {
                    const normAlias = cleanStr(p.alias);
                    return normAlias && (normAlias === normCode || normAlias === normName);
                });
            }

            return {
                id: idx,
                excelCode: rawCode || (matched ? matched.code : '') || `MISA_${idx + 1}`,
                excelName: rawName || rawCode,
                excelStock,
                excelPrice,
                excelUnit,
                excelRow: item,
                matchedProduct: matched || null,
                status: matched ? 'matched' : 'unmatched'
            };
        }).filter(Boolean);

        setMatchedData(result);
        setFileData([]);
        const stockSuffix = meta.stock_name ? `_${meta.stock_name}` : (meta.stock_code ? `_${meta.stock_code}` : '');
        const dateSuffix = meta.to_date ? `_chot_${meta.to_date}` : `_${new Date().toLocaleDateString('vi-VN').replace(/\//g, '-')}`;
        setUploadedFileName(`MISA_AMIS${stockSuffix}${dateSuffix}`);

        // Gộp cộng dồn các dòng khớp cùng 1 sản phẩm POS (phòng trường hợp đa kho), và reset về 0 các mã đã hết tồn trên MISA
        const updateMap = new Map();
        for (const item of result) {
            if (!item.matchedProduct) continue;
            const pid = item.matchedProduct.id;
            const prev = updateMap.get(pid);
            if (prev) {
                prev.accounting_stock += (item.excelStock || 0);
                if (!prev.accounting_price && item.excelPrice) prev.accounting_price = item.excelPrice;
            } else {
                updateMap.set(pid, {
                    id: pid,
                    accounting_price: item.excelPrice || 0,
                    accounting_stock: item.excelStock || 0
                });
            }
        }
        // Reset accounting_stock = 0 cho các sản phẩm còn tồn kế toán trên POS nhưng đã hết tồn trên MISA (khi đồng bộ toàn bộ kho)
        if (!meta.stock_code) {
            for (const p of products) {
                if (!updateMap.has(p.id) && Number(p.accounting_stock || 0) !== 0) {
                    updateMap.set(p.id, {
                        id: p.id,
                        accounting_stock: 0
                    });
                }
            }
        }
        const updateList = Array.from(updateMap.values());

        if (updateList.length === 0) {
            toast.error("Không tìm thấy mặt hàng nào trên POS khớp với dữ liệu MISA!");
            setView('import');
            setStep(3);
            setImportPage(1);
            return;
        }

        setUpdating(true);
        const toastId = toast.loading(`Đang tự động cập nhật ${updateList.length} mặt hàng vào kho kế toán...`);
        try {
            const res = await axios.post('/api/products/bulk-accounting-update', updateList);
            toast.success(res.data.message || `Đã tự động đồng bộ & cập nhật ${updateList.length}/${result.length} sản phẩm từ MISA vào kho kế toán!`, { id: toastId, duration: 5000 });
            await fetchProducts();
            setIsUpdateSuccess(true);
            queryClient.invalidateQueries(["products"]);
            const syncChannel = new BroadcastChannel("pos_data_sync");
            syncChannel.postMessage({ type: "PRODUCT_UPDATED" });
            syncChannel.close();
            // Bỏ qua bước cập nhật vào kho: Giữ ở màn hình danh sách kho kế toán
            setView('list');
        } catch (error) {
            console.error("Auto update MISA error:", error);
            toast.error("Lỗi khi tự động lưu dữ liệu MISA vào hệ thống", { id: toastId });
            setView('import');
            setStep(3);
        } finally {
            setUpdating(false);
        }
    };

    const handleQuickMisaSync = async () => {
        setUpdating(true);
        const toastId = toast.loading("Đang đồng bộ tồn kho từ MISA AMIS...");
        try {
            const res = await executeMisaAccountingSync(products);
            if (res.success) {
                await fetchProducts();
                queryClient.invalidateQueries(["products"]);
                toast.success(res.message, { id: toastId, duration: 5000 });
            } else {
                toast.error(res.message, { id: toastId, duration: 5000 });
            }
        } catch (err) {
            console.error("MISA quick sync error:", err);
            const msg = err.message || err.response?.data?.error || "Lỗi khi đồng bộ tồn kho từ MISA";
            toast.error(msg, { id: toastId, duration: 5000 });
        } finally {
            setUpdating(false);
        }
    };

    const handleManualMatch = (product) => {
        if (selectedMatchDataId === null) return;

        setMatchedData(prev => prev.map(item => {
            if (item.id === selectedMatchDataId) {
                return { ...item, matchedProduct: product, status: 'matched' };
            }
            return item;
        }));

        toast.success(`Đã ghép với "${product.name}"`);
        setShowMatchModal(false);
        setSelectedMatchDataId(null);
    };

    // Pre-check Stats
    const stats = useMemo(() => {
        if (view !== 'import' || step !== 3) {
            return { total: 0, matched: 0, unmatched: 0, discrepancy: 0, perfect: 0, discrepancyQty: 0, discrepancyValue: 0 };
        }
        const matchedItems = matchedData.filter(i => i.status === 'matched');
        const unmatchedItems = matchedData.filter(i => i.status === 'unmatched');
        const discrepancyItems = matchedItems.filter(i => (i.excelStock !== (i.matchedProduct?.stock || 0)));
        const perfectItems = matchedItems.filter(i => (i.excelStock === (i.matchedProduct?.stock || 0)));

        const totalExcelValue = matchedItems.reduce((sum, i) => sum + (i.excelPrice * i.excelStock), 0);
        const totalPosValue = matchedItems.reduce((sum, i) => sum + (i.excelPrice * (i.matchedProduct?.stock || 0)), 0);

        return {
            total: matchedData.length,
            matched: matchedItems.length,
            unmatched: unmatchedItems.length,
            discrepancy: discrepancyItems.length,
            perfect: perfectItems.length,
            discrepancyQty: matchedItems.reduce((sum, i) => sum + (i.excelStock - (i.matchedProduct?.stock || 0)), 0),
            discrepancyValue: totalExcelValue - totalPosValue
        };
    }, [matchedData, view, step]);

    // Import filter & search
    const filteredImportData = useMemo(() => {
        return matchedData.filter(item => {
            const matchesSearch = !importSearch ||
                item.excelCode.toLowerCase().includes(importSearch.toLowerCase()) ||
                item.excelName.toLowerCase().includes(importSearch.toLowerCase()) ||
                (item.matchedProduct?.name || '').toLowerCase().includes(importSearch.toLowerCase()) ||
                (item.matchedProduct?.code || '').toLowerCase().includes(importSearch.toLowerCase());

            let matchesFilter = true;
            if (importFilter === 'unmatched') matchesFilter = item.status === 'unmatched';
            if (importFilter === 'matched') matchesFilter = item.status === 'matched';
            if (importFilter === 'discrepancy') matchesFilter = item.status === 'matched' && (item.excelStock !== (item.matchedProduct?.stock || 0));
            if (importFilter === 'perfect') matchesFilter = item.status === 'matched' && (item.excelStock === (item.matchedProduct?.stock || 0));

            const matchesCoded = !importShowOnlyCoded || (item.matchedProduct && item.matchedProduct.code);

            return matchesSearch && matchesFilter && matchesCoded;
        });
    }, [matchedData, importSearch, importFilter, importShowOnlyCoded]);

    const sortedImportData = useMemo(() => {
        let items = [...filteredImportData];
        if (importSort.key) {
            items.sort((a, b) => {
                let aVal, bVal;
                if (importSort.key === 'status') { aVal = a.status; bVal = b.status; }
                else if (importSort.key === 'excelCode') { aVal = a.excelCode; bVal = b.excelCode; }
                else if (importSort.key === 'excelStock') { aVal = a.excelStock; bVal = b.excelStock; }
                else if (importSort.key === 'posStock') {
                    aVal = a.matchedProduct ? a.matchedProduct.stock : -999999;
                    bVal = b.matchedProduct ? b.matchedProduct.stock : -999999;
                }
                else if (importSort.key === 'diff') {
                    aVal = a.matchedProduct ? (a.matchedProduct.stock - a.excelStock) : -999999;
                    bVal = b.matchedProduct ? (b.matchedProduct.stock - b.excelStock) : -999999;
                }
                else { aVal = a[importSort.key]; bVal = b[importSort.key]; }

                if (aVal < bVal) return importSort.direction === 'asc' ? -1 : 1;
                if (aVal > bVal) return importSort.direction === 'asc' ? 1 : -1;
                return 0;
            });
        }
        return items;
    }, [filteredImportData, importSort]);

    const paginatedImportData = useMemo(() => {
        const start = (importPage - 1) * importItemsPerPage;
        return sortedImportData.slice(start, start + importItemsPerPage);
    }, [sortedImportData, importPage, importItemsPerPage]);

    // Update to Database
    const handleUpdate = async () => {
        const updateList = matchedData
            .filter(item => item.matchedProduct)
            .map(item => {
                const payload = {
                    id: item.matchedProduct.id,
                    accounting_price: item.excelPrice || 0,
                    accounting_stock: item.excelStock || 0
                };
                // Tuyệt đối không cập nhật ĐVT (unit) của sản phẩm: Nghiệp vụ đối chiếu kế toán chỉ đối chiếu số lượng và đơn giá sổ sách, bảo lưu ĐVT gốc của phần mềm
                return payload;
            });

        if (updateList.length === 0) {
            toast.error("Chưa có sản phẩm nào được khớp mã để cập nhật!");
            return;
        }

        setUpdating(true);
        try {
            const res = await axios.post('/api/products/bulk-accounting-update', updateList);
            toast.success(res.data.message || `Đã cập nhật thành công ${updateList.length} mặt hàng!`);
            await fetchProducts();
            setIsUpdateSuccess(true);
            queryClient.invalidateQueries(["products"]);
            const syncChannel = new BroadcastChannel("pos_data_sync");
            syncChannel.postMessage({ type: "PRODUCT_UPDATED" });
            syncChannel.close();
        } catch (error) {
            console.error(error);
            toast.error("Lỗi khi cập nhật dữ liệu vào hệ thống");
        } finally {
            setUpdating(false);
        }
    };

    // Export Excel Reports
    const handleExportImportData = async () => {
        if (sortedImportData.length === 0) {
            toast.error("Không có dữ liệu để xuất!");
            return;
        }

        const exportData = sortedImportData.map(item => {
            const posStock = item.matchedProduct ? item.matchedProduct.stock : 0;
            const diff = item.matchedProduct ? (posStock - item.excelStock) : 0;
            const diffValue = diff * (item.excelPrice || (item.matchedProduct?.cost_price || 0));

            return {
                "Mã hàng (Excel)": item.excelCode,
                "Tên hàng (Excel)": item.excelName,
                "Tên sản phẩm (POS)": item.matchedProduct?.name || "Chưa khớp",
                "Mã hàng (POS)": item.matchedProduct?.code || "---",
                "Đơn vị tính (POS)": item.matchedProduct?.unit || "---",
                "Đơn vị tính (Excel)": item.excelUnit || "---",
                "Tồn thực tế (Kho POS)": item.matchedProduct ? item.matchedProduct.stock : "---",
                "Tồn sổ sách (Kho Kế toán)": item.excelStock,
                "Chênh lệch (Thực tế - Sổ sách)": item.matchedProduct ? diff : "---",
                "Đơn giá kế toán": item.excelPrice,
                "Giá trị chênh lệch": item.matchedProduct ? diffValue : "---",
                "Trạng thái đối soát": item.status === 'matched'
                    ? (diff === 0 ? 'Khớp hoàn toàn' : (diff > 0 ? 'Lệch thừa thực tế' : 'Lệch thiếu thực tế'))
                    : 'Chưa khớp mã trong POS'
            };
        });

        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Doi_Soat_Kho");

        const colWidths = Object.keys(exportData[0]).map(key => ({
            wch: Math.max(key.length, ...exportData.map(row => String(row[key] || '').length)) + 2
        }));
        ws['!cols'] = colWidths;

        const filename = `Bao_Cao_Doi_Soat_Kho_${new Date().toLocaleDateString('vi-VN').replace(/\//g, '-')}.xlsx`;
        const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });

        try {
            const { saveOrOpenFile } = await import('../../utils/downloadHelper');
            await saveOrOpenFile(wbout, filename, true);
            toast.success("Đã xuất file báo cáo đối soát chênh lệch!");
        } catch (err) {
            console.error("Export Error:", err);
            toast.error("Lỗi khi xuất file");
        }
    };

    const handleExportDashboardData = async () => {
        if (sortedProducts.length === 0) {
            toast.error("Không có dữ liệu để xuất!");
            return;
        }

        const exportData = sortedProducts.map(p => {
            const diff = (p.stock || 0) - (p.accounting_stock || 0);
            const totalValue = (p.accounting_price || 0) * (p.accounting_stock || 0);

            return {
                "Mã hàng": p.code || "---",
                "Tên sản phẩm": p.name,
                "Đơn vị tính": p.unit || "---",
                "Tồn thực tế (POS)": p.stock || 0,
                "Tồn sổ sách (Kế toán)": p.accounting_stock || 0,
                "Chênh lệch (Thực tế - Sổ sách)": diff,
                "Đơn giá (Kế toán)": p.accounting_price || 0,
                "Tổng giá trị sổ sách": totalValue,
                "Trạng thái": diff === 0 ? 'Cân bằng' : (diff > 0 ? 'Thừa thực tế' : 'Thiếu thực tế')
            };
        });

        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "So_Ke_Toan_Kho");

        const colWidths = Object.keys(exportData[0]).map(key => ({
            wch: Math.max(key.length, ...exportData.map(row => String(row[key] || '').length)) + 2
        }));
        ws['!cols'] = colWidths;

        const filename = `So_Ke_Toan_Kho_${new Date().toLocaleDateString('vi-VN').replace(/\//g, '-')}.xlsx`;
        const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });

        try {
            const { saveOrOpenFile } = await import('../../utils/downloadHelper');
            await saveOrOpenFile(wbout, filename, true);
            toast.success("Đã xuất file sổ kế toán kho!");
        } catch (err) {
            console.error("Export Error:", err);
            toast.error("Lỗi khi xuất file");
        }
    };

    // Dashboard Filtering & Sorting
    const filteredProducts = useMemo(() => {
        return products.filter(p => {
            const matchesSearch = !searchQuery ||
                p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (p.code && p.code.toLowerCase().includes(searchQuery.toLowerCase()));

            const hasDiscrepancy = (p.accounting_stock || 0) !== (p.stock || 0);
            const hasCode = p.code && p.code.trim() !== '';

            let matches = matchesSearch;
            if (showDiscrepancyOnly) matches = matches && hasDiscrepancy;
            if (showOnlyCoded) matches = matches && hasCode;

            return matches;
        });
    }, [products, searchQuery, showDiscrepancyOnly, showOnlyCoded]);

    const sortedProducts = useMemo(() => {
        let sortableItems = [...filteredProducts];
        if (sortConfig.key !== null) {
            sortableItems.sort((a, b) => {
                let aValue = a[sortConfig.key];
                let bValue = b[sortConfig.key];

                if (sortConfig.key === 'diff') {
                    aValue = (a.stock || 0) - (a.accounting_stock || 0);
                    bValue = (b.stock || 0) - (b.accounting_stock || 0);
                }

                if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
                if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
                return 0;
            });
        }
        return sortableItems;
    }, [filteredProducts, sortConfig]);

    const paginatedProducts = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return sortedProducts.slice(start, start + itemsPerPage);
    }, [sortedProducts, currentPage, itemsPerPage]);

    const handleSort = (key) => {
        let direction = 'asc';
        if (sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const SortIcon = ({ columnKey }) => {
        if (sortConfig.key !== columnKey) return <ArrowUpDown size={12} className="ml-1 opacity-30" />;
        return sortConfig.direction === 'asc'
            ? <ChevronDown size={12} className="ml-1 rotate-180 text-emerald-500" />
            : <ChevronDown size={12} className="ml-1 text-emerald-500" />;
    };

    const handleQuickAuditSave = async (auditData) => {
        try {
            await axios.post("/api/inventory/audit", auditData);
            toast.success("Đã cập nhật kho thành công!");
            queryClient.invalidateQueries(["products"]);
            const syncChannel = new BroadcastChannel("pos_data_sync");
            syncChannel.postMessage({ type: "PRODUCT_UPDATED" });
            syncChannel.close();
            fetchProducts();
        } catch (err) {
            console.error(err);
            toast.error("Lỗi khi cập nhật kho");
            throw err;
        }
    };

    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, showDiscrepancyOnly, showOnlyCoded]);

    useEffect(() => {
        setImportPage(1);
    }, [importSearch, importFilter]);

    const globalStats = useMemo(() => {
        const withStock = products.filter(p => (p.accounting_stock || 0) !== 0 || (p.stock || 0) !== 0);
        const discrepancyCount = products.filter(p => (p.accounting_stock || 0) !== (p.stock || 0)).length;
        const totalAccountingValue = products.reduce((sum, p) => sum + ((p.accounting_price || 0) * (p.accounting_stock || 0)), 0);

        return {
            total: products.length,
            withStock: withStock.length,
            discrepancy: discrepancyCount,
            totalValue: totalAccountingValue
        };
    }, [products]);

    return (
        <div className="pt-2 px-3 md:px-6 pb-20 w-full min-h-screen transition-colors">
            <div className="max-w-[1800px] mx-auto space-y-4 pb-32">
                {/* Master Header — Clean Single-Row Command Layout */}
                <div className="relative pt-1 pb-1">
                    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                        {/* Title + Status Pill */}
                        <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-12 h-12 bg-primary/12 dark:bg-primary/20 text-primary rounded-2xl flex items-center justify-center shrink-0">
                                <Scale size={24} strokeWidth={2.3} />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase leading-tight">
                                        {view === 'invoices' ? 'Theo Dõi Xuất Hóa Đơn Khách Hàng' : 'Sổ Kế Toán & Đối Soát Kho'}
                                    </h1>
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-primary/12 text-primary">
                                        {view === 'invoices' ? 'Theo Ngày & Nợ HĐ' : (view === 'import' ? `Đối Soát Bước ${step}/3` : 'Sổ Sách Hiện Tại')}
                                    </span>
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium truncate">
                                    {view === 'invoices'
                                        ? 'Theo dõi hóa đơn đã xuất hoặc cần xuất thêm theo từng khách hàng, từng đơn hàng trong ngày và nợ HĐ.'
                                        : 'Đối soát chênh lệch giữa Kho thực tế (POS) và Kho sổ sách (Kế toán), hỗ trợ đồng bộ MISA & xuất Excel.'}
                                </p>
                            </div>
                        </div>

                        {/* Top Action Buttons — Compact & Cohesive on 1 Row */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {view === 'list' && (
                                <>
                                    {/* MISA Sync Split Group */}
                                    <div
                                        style={isGlassTheme ? cardGlassStyle : undefined}
                                        className={cn(
                                            "inline-flex items-center rounded-2xl border overflow-hidden",
                                            !isGlassTheme && "bg-white/80 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1]"
                                        )}
                                    >
                                        <button
                                            type="button"
                                            onClick={handleQuickMisaSync}
                                            disabled={updating}
                                            className="px-3.5 py-2 hover:bg-primary/10 text-primary font-extrabold text-[11.5px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                                            title="Đồng bộ ngay tồn kho MISA AMIS theo cấu hình đã lưu"
                                        >
                                            <Cloud size={15} className={updating ? "animate-spin" : ""} />
                                            <span>Đồng bộ MISA</span>
                                        </button>
                                        <div className="w-px h-5 bg-black/[0.08] dark:bg-white/[0.1]" />
                                        <button
                                            type="button"
                                            onClick={() => setShowMisaModal(true)}
                                            className="px-2.5 py-2 hover:bg-primary/10 text-slate-500 dark:text-slate-300 hover:text-primary flex items-center justify-center transition-colors cursor-pointer"
                                            title="Cấu hình kho, ngày chốt sổ và kết nối MISA AMIS"
                                        >
                                            <Settings size={15} />
                                        </button>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleExportDashboardData}
                                        style={isGlassTheme ? cardGlassStyle : undefined}
                                        className={cn(
                                            "px-3.5 py-2 rounded-2xl border font-extrabold text-[11.5px] uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer text-slate-700 dark:text-slate-200 hover:text-primary",
                                            !isGlassTheme && "bg-white/80 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1]"
                                        )}
                                        title="Xuất sổ kế toán ra Excel"
                                    >
                                        <FileSpreadsheet size={15} className="text-primary" />
                                        <span>Xuất Excel</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => { setView('import'); setStep(1); }}
                                        className="px-4 py-2 bg-primary hover:opacity-95 text-white rounded-2xl font-extrabold text-[11.5px] uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-all active:scale-95 cursor-pointer"
                                    >
                                        <Upload size={15} />
                                        <span>Đối Soát Mới</span>
                                    </button>
                                </>
                            )}

                            {view === 'import' && (
                                <>
                                    {step === 3 && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={handleExportImportData}
                                                style={isGlassTheme ? cardGlassStyle : undefined}
                                                className={cn(
                                                    "px-3.5 py-2 rounded-2xl border font-extrabold text-[11.5px] uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer text-slate-700 dark:text-slate-200 hover:text-primary",
                                                    !isGlassTheme && "bg-white/80 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1]"
                                                )}
                                            >
                                                <FileSpreadsheet size={15} className="text-primary" />
                                                <span>Xuất Báo Cáo</span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={handleUpdate}
                                                disabled={updating || isUpdateSuccess}
                                                className={cn(
                                                    "px-4 py-2 text-white rounded-2xl font-extrabold flex items-center gap-2 shadow-sm transition-all disabled:opacity-50 text-[11.5px] uppercase tracking-wider cursor-pointer",
                                                    isUpdateSuccess ? "bg-slate-400" : "bg-primary hover:opacity-95"
                                                )}
                                            >
                                                <CheckCircle size={15} />
                                                <span>{updating ? 'Đang cập nhật...' : (isUpdateSuccess ? 'Đã Cập Nhật' : 'Cập Nhật Hệ Thống')}</span>
                                            </button>
                                        </>
                                    )}

                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (isUpdateSuccess) {
                                                setView('list');
                                                setStep(1);
                                                setFileData([]);
                                                setIsUpdateSuccess(false);
                                            } else if (step === 3 && (!fileData || fileData.length === 0)) {
                                                setView('list');
                                                setStep(1);
                                            } else if (step > 1) {
                                                setStep(step - 1);
                                            } else {
                                                setView('list');
                                            }
                                        }}
                                        style={isGlassTheme ? cardGlassStyle : undefined}
                                        className={cn(
                                            "px-3.5 py-2 rounded-2xl border font-extrabold transition-all text-[11.5px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-200",
                                            !isGlassTheme && "bg-white/80 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1]"
                                        )}
                                    >
                                        <ArrowLeft size={15} />
                                        <span>{isUpdateSuccess ? 'Đóng đối soát' : (step === 1 ? 'Hủy bỏ' : 'Quay lại')}</span>
                                    </button>
                                </>
                            )}

                            <button
                                type="button"
                                onClick={() => setShowGuideModal(true)}
                                style={isGlassTheme ? cardGlassStyle : undefined}
                                className={cn(
                                    "w-9 h-9 rounded-2xl border flex items-center justify-center transition-all active:scale-95 cursor-pointer text-slate-500 dark:text-slate-300 hover:text-primary",
                                    !isGlassTheme && "bg-white/80 dark:bg-white/[0.05] border-black/[0.08] dark:border-white/[0.1]"
                                )}
                                title="Xem hướng dẫn sử dụng sổ kế toán & đối soát kho"
                            >
                                <HelpCircle size={17} />
                            </button>
                        </div>
                    </div>

                    {/* Segmented Navigation Tabs */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <div
                            style={isGlassTheme ? cardGlassStyle : undefined}
                            className={cn(
                                "inline-flex items-center gap-1 p-1 rounded-2xl border",
                                !isGlassTheme && "bg-black/[0.04] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08]"
                            )}
                        >
                            <button
                                type="button"
                                onClick={() => setView('list')}
                                className={cn(
                                    "px-4 py-2 rounded-xl font-extrabold text-[11.5px] uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer",
                                    (view === 'list' || view === 'import')
                                        ? "bg-primary text-white shadow-xs"
                                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                )}
                            >
                                <Scale size={14} strokeWidth={2.4} />
                                <span>Sổ Kế Toán & Đối Soát Kho</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setView('invoices')}
                                className={cn(
                                    "px-4 py-2 rounded-xl font-extrabold text-[11.5px] uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer",
                                    view === 'invoices'
                                        ? "bg-primary text-white shadow-xs"
                                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                )}
                            >
                                <Receipt size={14} strokeWidth={2.4} />
                                <span>Theo Dõi Xuất Hóa Đơn Khách Hàng</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* VIEW 3: THEO DÕI XUẤT HÓA ĐƠN TRONG NGÀY */}
                {view === 'invoices' && (
                    <DailyInvoiceTracker />
                )}

                {/* VIEW 1: DASHBOARD / SỔ SÁCH HIỆN TẠI */}
                {view === 'list' && (
                    <div className="space-y-4">
                        {/* Unified 4-Column Executive KPI Strip */}
                        <div
                            style={isGlassTheme ? cardGlassStyle : undefined}
                            className={cn(
                                "grid grid-cols-2 lg:grid-cols-4 rounded-[24px] border overflow-hidden lg:divide-x divide-black/[0.06] dark:divide-white/[0.08] shadow-[0_8px_30px_-14px_rgba(0,0,0,0.08)]",
                                !isGlassTheme && "bg-white/85 dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08]"
                            )}
                        >
                            {/* Tổng danh mục */}
                            <div className="p-4 md:px-5 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-2xl bg-primary/10 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0">
                                        <Package size={19} strokeWidth={2.3} />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
                                            Tổng danh mục
                                        </p>
                                        <p className="text-xl md:text-2xl font-black text-slate-900 dark:text-white tabular-nums leading-tight mt-0.5">
                                            {globalStats.total.toLocaleString('vi-VN')}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Có tồn kho */}
                            <div className="p-4 md:px-5 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                        <Database size={19} strokeWidth={2.3} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <p className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
                                                Có tồn kho
                                            </p>
                                            {globalStats.total > 0 && (
                                                <span className="text-[9.5px] font-extrabold px-1.5 py-0.2 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 tabular-nums">
                                                    {Math.round((globalStats.withStock / globalStats.total) * 100)}%
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xl md:text-2xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums leading-tight mt-0.5">
                                            {globalStats.withStock.toLocaleString('vi-VN')}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Lệch tồn kho (clickable quick filter) */}
                            <button
                                type="button"
                                onClick={() => setShowDiscrepancyOnly((v) => !v)}
                                className={cn(
                                    "p-4 md:px-5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer border-t lg:border-t-0 border-black/[0.06] dark:border-white/[0.08]",
                                    showDiscrepancyOnly
                                        ? "bg-rose-500/[0.08] dark:bg-rose-500/[0.12]"
                                        : "hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                                )}
                                title="Bấm để lọc nhanh các mặt hàng bị lệch tồn kho"
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                                        <AlertTriangle size={19} strokeWidth={2.3} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <p className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
                                                Lệch tồn kho
                                            </p>
                                            {showDiscrepancyOnly && (
                                                <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-rose-500 text-white uppercase">
                                                    Đang lọc
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xl md:text-2xl font-black text-rose-600 dark:text-rose-400 tabular-nums leading-tight mt-0.5">
                                            {globalStats.discrepancy.toLocaleString('vi-VN')}
                                        </p>
                                    </div>
                                </div>
                            </button>

                            {/* Trị giá sổ sách */}
                            <div className="p-4 md:px-5 flex items-center justify-between gap-3 border-t lg:border-t-0 border-black/[0.06] dark:border-white/[0.08]">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                                        <Calculator size={19} strokeWidth={2.3} />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
                                            Trị giá sổ sách
                                        </p>
                                        <p className="text-lg md:text-xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight leading-tight mt-0.5 truncate">
                                            {(globalStats.totalValue || 0).toLocaleString('vi-VN')}đ
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Unified Glass Table Card with Integrated Search & Filter Toolbar */}
                        <div
                            style={isGlassTheme ? cardGlassStyle : undefined}
                            className={cn(
                                "rounded-[24px] border shadow-[0_12px_36px_-16px_rgba(0,0,0,0.1)] overflow-hidden min-h-[500px] flex flex-col",
                                !isGlassTheme && "bg-white/90 dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08]"
                            )}
                        >
                            {/* Integrated Toolbar */}
                            <div className="px-4 md:px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
                                <div className="relative flex-1 group">
                                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" />
                                    <input
                                        type="text"
                                        placeholder="Tìm kiếm theo mã hàng hoặc tên sản phẩm..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full pl-10 pr-9 py-2 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] focus:border-primary/50 focus:bg-white dark:focus:bg-white/[0.08] rounded-xl outline-none font-semibold text-sm text-slate-900 dark:text-white transition-all placeholder:text-slate-400"
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setSearchQuery('')}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg hover:bg-black/[0.06] dark:hover:bg-white/[0.1] text-slate-400 hover:text-slate-600 flex items-center justify-center cursor-pointer"
                                        >
                                            <X size={13} />
                                        </button>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setShowDiscrepancyOnly(!showDiscrepancyOnly)}
                                        className={cn(
                                            "flex items-center gap-1.5 px-3.5 py-2 rounded-xl cursor-pointer select-none border font-extrabold text-[11px] uppercase tracking-wider transition-all",
                                            showDiscrepancyOnly
                                                ? "bg-rose-500 border-rose-500 text-white shadow-xs"
                                                : "bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:border-rose-400 hover:text-rose-600"
                                        )}
                                    >
                                        <AlertTriangle size={14} />
                                        <span>Chỉ xem lệch tồn</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setShowOnlyCoded(!showOnlyCoded)}
                                        className={cn(
                                            "flex items-center gap-1.5 px-3.5 py-2 rounded-xl cursor-pointer select-none border font-extrabold text-[11px] uppercase tracking-wider transition-all",
                                            showOnlyCoded
                                                ? "bg-primary border-primary text-white shadow-xs"
                                                : "bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:border-primary/40 hover:text-primary"
                                        )}
                                    >
                                        <Tag size={14} />
                                        <span>Có mã hàng</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => fetchProducts()}
                                        className="w-9 h-9 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] text-slate-500 dark:text-slate-300 rounded-xl hover:text-primary hover:border-primary/40 flex items-center justify-center transition-all cursor-pointer active:scale-95"
                                        title="Tải lại danh sách"
                                    >
                                        <RefreshCw size={15} />
                                    </button>
                                </div>
                            </div>

                            {/* Table */}
                            <div className="overflow-x-auto flex-1">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-black/[0.025] dark:bg-white/[0.03] border-b border-black/[0.06] dark:border-white/[0.08] text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                            <th className="px-5 py-3 cursor-pointer hover:text-slate-800 dark:hover:text-white transition-colors" onClick={() => handleSort('code')}>
                                                <div className="flex items-center gap-1.5">Mã hàng <SortIcon columnKey="code" /></div>
                                            </th>
                                            <th className="px-5 py-3 cursor-pointer hover:text-slate-800 dark:hover:text-white transition-colors" onClick={() => handleSort('name')}>
                                                <div className="flex items-center gap-1.5">Tên sản phẩm <SortIcon columnKey="name" /></div>
                                            </th>
                                            <th className="px-5 py-3 text-right cursor-pointer hover:text-primary transition-colors" onClick={() => handleSort('stock')}>
                                                <div className="flex items-center justify-end gap-1.5 text-primary">Kho Thực Tế (POS) <SortIcon columnKey="stock" /></div>
                                            </th>
                                            <th className="px-5 py-3 text-right cursor-pointer hover:text-sky-600 transition-colors" onClick={() => handleSort('accounting_stock')}>
                                                <div className="flex items-center justify-end gap-1.5 text-sky-600 dark:text-sky-400">Kho Sổ Sách (KT) <SortIcon columnKey="accounting_stock" /></div>
                                            </th>
                                            <th className="px-5 py-3 text-right cursor-pointer hover:text-rose-600 transition-colors" onClick={() => handleSort('diff')}>
                                                <div className="flex items-center justify-end gap-1.5 text-rose-600 dark:text-rose-400">Chênh lệch <SortIcon columnKey="diff" /></div>
                                            </th>
                                            <th className="px-5 py-3 text-center">Trạng thái đối soát</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06] text-sm">
                                        {paginatedProducts.map((p) => {
                                            const diff = (p.stock || 0) - (p.accounting_stock || 0);

                                            return (
                                                <tr key={p.id} className="hover:bg-primary/[0.035] dark:hover:bg-white/[0.03] transition-colors">
                                                    <td className="px-5 py-3 font-mono font-bold text-[11.5px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                                        <span className="bg-black/[0.045] dark:bg-white/[0.07] px-2.5 py-1 rounded-lg">
                                                            {p.code || '—'}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3">
                                                        <div className="flex flex-col min-w-0">
                                                            <span className="font-extrabold text-[13.5px] text-slate-900 dark:text-white leading-snug">
                                                                {p.name}
                                                            </span>
                                                            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mt-0.5">
                                                                {p.unit || 'ĐVT'}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3 text-right font-black tabular-nums whitespace-nowrap">
                                                        <span className={cn(
                                                            "text-[15px]",
                                                            (p.stock || 0) < 0 ? "text-rose-600 dark:text-rose-400" : "text-primary"
                                                        )}>
                                                            {(p.stock || 0).toLocaleString('vi-VN')}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3 text-right font-black tabular-nums text-sky-600 dark:text-sky-400 whitespace-nowrap">
                                                        <span className="text-[15px]">{(p.accounting_stock || 0).toLocaleString('vi-VN')}</span>
                                                    </td>
                                                    <td className="px-5 py-3 text-right font-black tabular-nums whitespace-nowrap">
                                                        {diff === 0 ? (
                                                            <span className="text-slate-400 font-bold text-xs">0</span>
                                                        ) : diff > 0 ? (
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-black">
                                                                +{diff.toLocaleString('vi-VN')}
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-black">
                                                                {diff.toLocaleString('vi-VN')}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3 text-center whitespace-nowrap">
                                                        {diff === 0 ? (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] font-extrabold rounded-full uppercase tracking-wide">
                                                                <CheckCircle2 size={12} /> Khớp hoàn toàn
                                                            </span>
                                                        ) : diff > 0 ? (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 text-primary text-[11px] font-extrabold rounded-full uppercase tracking-wide">
                                                                <TrendingUp size={12} /> Thực tế nhiều hơn
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[11px] font-extrabold rounded-full uppercase tracking-wide">
                                                                <AlertTriangle size={12} /> Sổ sách nhiều hơn
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {paginatedProducts.length === 0 && (
                                <div className="flex-1 flex flex-col items-center justify-center py-20 text-slate-400">
                                    <Search size={36} className="mb-3 opacity-30" />
                                    <p className="font-extrabold uppercase tracking-wider text-xs">Không tìm thấy mặt hàng nào</p>
                                </div>
                            )}

                            {/* Pagination */}
                            <div className="px-5 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-3">
                                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                                    Hiển thị <strong className="text-slate-800 dark:text-slate-200">{filteredProducts.length === 0 ? 0 : Math.min(filteredProducts.length, (currentPage - 1) * itemsPerPage + 1)}–{Math.min(filteredProducts.length, currentPage * itemsPerPage)}</strong> / {filteredProducts.length.toLocaleString('vi-VN')} mặt hàng
                                </p>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={currentPage === 1}
                                        onClick={() => setCurrentPage(currentPage - 1)}
                                        className="px-3.5 py-1.5 bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 hover:text-primary text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs disabled:opacity-35 transition-colors cursor-pointer"
                                    >
                                        Trang trước
                                    </button>
                                    <span className="text-xs font-extrabold text-slate-800 dark:text-white px-2 tabular-nums">
                                        {currentPage} / {Math.max(1, Math.ceil(filteredProducts.length / itemsPerPage))}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={currentPage >= Math.ceil(filteredProducts.length / itemsPerPage)}
                                        onClick={() => setCurrentPage(currentPage + 1)}
                                        className="px-3.5 py-1.5 bg-black/[0.04] dark:bg-white/[0.06] hover:bg-primary/12 hover:text-primary text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs disabled:opacity-35 transition-colors cursor-pointer"
                                    >
                                        Trang sau
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* VIEW 2: IMPORT & ĐỐI SOÁT EXCEL WORKFLOW */}
                {view === 'import' && (
                    <div className="space-y-6">
                        {/* STEP 1: UPLOAD FILE */}
                        {step === 1 && (
                            <div
                                style={isGlassTheme ? cardGlassStyle : undefined}
                                className={cn(
                                    "p-7 md:p-10 rounded-[28px] border shadow-[0_16px_44px_-16px_rgba(0,0,0,0.12)] max-w-2xl mx-auto text-center flex flex-col items-center",
                                    !isGlassTheme && "bg-white/90 dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08]"
                                )}
                            >
                                <div className="w-16 h-16 bg-primary/12 dark:bg-primary/20 text-primary rounded-2xl flex items-center justify-center mb-4">
                                    <FileSpreadsheet size={32} strokeWidth={2.2} />
                                </div>
                                <h2 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                                    Tải Lên File Excel Đối Soát
                                </h2>
                                <p className="text-slate-500 dark:text-slate-400 text-xs md:text-sm max-w-md mt-1.5 mb-6 font-medium leading-relaxed">
                                    Nhập file Excel xuất từ LyangPOS (<code className="px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-[11px]">danh_sach_san_pham.xlsx</code>) hoặc bảng kê kiểm kho kế toán để đối chiếu với kho thực tế.
                                </p>

                                <div className="relative group w-full">
                                    <input
                                        type="file"
                                        accept=".xlsx, .xls, .csv"
                                        onChange={handleFileUpload}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                    />
                                    <div className="border-2 border-dashed border-black/[0.12] dark:border-white/[0.14] group-hover:border-primary/60 rounded-2xl p-8 md:p-10 transition-all bg-black/[0.02] dark:bg-white/[0.025] group-hover:bg-primary/[0.045] text-center">
                                        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-3.5 transition-transform">
                                            <Upload className={cn(analyzing && "")} size={24} strokeWidth={2.3} />
                                        </div>
                                        <p className="text-xs md:text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">
                                            {analyzing ? "Đang đọc dữ liệu..." : "Kéo thả hoặc bấm để chọn file Excel"}
                                        </p>
                                        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5 font-semibold">
                                            Hỗ trợ định dạng .xlsx, .xls, .csv
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-6 pt-6 border-t border-black/[0.06] dark:border-white/[0.08] w-full flex flex-col items-center">
                                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-[0.2em] mb-3.5">
                                        Hoặc đồng bộ trực tuyến
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setShowMisaModal(true)}
                                        className="w-full p-4 rounded-2xl bg-primary/[0.06] hover:bg-primary/[0.11] dark:bg-primary/[0.12] dark:hover:bg-primary/[0.18] border border-primary/20 hover:border-primary/40 flex items-center justify-between gap-3 transition-all group cursor-pointer active:scale-[0.99]"
                                    >
                                        <div className="flex items-center gap-3.5 text-left min-w-0">
                                            <div className="w-11 h-11 rounded-2xl bg-primary text-white flex items-center justify-center shadow-sm transition-transform shrink-0">
                                                <Cloud size={21} strokeWidth={2.2} />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-xs md:text-sm font-black text-slate-900 dark:text-white group-hover:text-primary transition-colors">
                                                    Lấy Tồn Kho Trực Tiếp Từ MISA AMIS Kế Toán (API)
                                                </div>
                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                                                    Kết nối Open API, lấy số dư tồn kho tức thì không cần xuất file Excel thủ công
                                                </div>
                                            </div>
                                        </div>
                                        <ArrowRight size={18} className="text-primary transition-transform shrink-0" />
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* STEP 2: COLUMN MAPPING */}
                        {step === 2 && (
                            <div className="bg-transparent p-8 md:p-10 rounded-[2.5rem] border border-slate-300 dark:border-slate-800 shadow-sm max-w-3xl mx-auto">
                                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-200 dark:border-slate-800">
                                    <Columns className="text-emerald-600 dark:text-emerald-400" size={24} />
                                    <div>
                                        <h2 className="text-xl font-black text-slate-900 dark:text-slate-100 uppercase">Khớp Cột Dữ Liệu Excel</h2>
                                        <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold">Tệp: <span className="text-emerald-600 font-black">{uploadedFileName}</span> ({fileData.length} dòng dữ liệu)</p>
                                    </div>
                                </div>

                                {/* CHỌN DÒNG TIÊU ĐỀ (HEADER ROW) */}
                                <div className="mb-6 p-5 bg-emerald-500/5 dark:bg-emerald-500/10 rounded-2xl border-2 border-emerald-500/30">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider">Bước 1</span>
                                                <label className="text-sm font-black text-slate-800 dark:text-slate-100 uppercase">
                                                    Chọn Dòng Tiêu Đề Cột (Header Row)
                                                </label>
                                            </div>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                                Hệ thống tự động hỗ trợ <span className="text-emerald-600 dark:text-emerald-400 font-bold">ghép 2 dòng tiêu đề đã merge ô</span> (như bảng Nhập - Xuất - Tồn của kế toán MISA, FAST...).
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setShowSheetPreview(!showSheetPreview)}
                                            className="px-3 py-1.5 rounded-xl bg-transparent text-emerald-700 dark:text-emerald-300 font-bold text-xs border border-emerald-500/30 hover:bg-emerald-50/50 transition-all flex items-center gap-2 whitespace-nowrap self-start sm:self-auto cursor-pointer"
                                        >
                                            <Eye size={14} />
                                            <span>{showSheetPreview ? "Ẩn bảng tính" : "Xem trước bảng tính"}</span>
                                        </button>
                                    </div>

                                    {/* Header Mode Switcher */}
                                    <div className="flex flex-wrap items-center gap-2 mb-4">
                                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Kiểu tiêu đề:</span>
                                        <div className="flex items-center gap-1.5 p-1 bg-slate-200/60 dark:bg-slate-800 rounded-xl">
                                            <button
                                                type="button"
                                                onClick={() => applyHeaderRow(rawMatrix, headerRowIndex, 'merged_two_rows')}
                                                className={cn(
                                                    "px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer",
                                                    headerMode === 'merged_two_rows'
                                                        ? "bg-slate-900 text-white dark:bg-slate-900 dark:text-emerald-400 shadow-sm"
                                                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                                                )}
                                            >
                                                <Sparkles size={13} />
                                                <span>Ghép 2 dòng (Dòng Merge)</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => applyHeaderRow(rawMatrix, headerRowIndex, 'single')}
                                                className={cn(
                                                    "px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer",
                                                    headerMode === 'single'
                                                        ? "bg-slate-900 text-white dark:bg-slate-900 dark:text-slate-100 shadow-sm"
                                                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                                                )}
                                            >
                                                <span>1 dòng tiêu đề đơn</span>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Dropdown Selector for Header Row */}
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                                        <div className="sm:col-span-2">
                                            <select
                                                value={headerRowIndex}
                                                onChange={(e) => applyHeaderRow(rawMatrix, parseInt(e.target.value), headerMode)}
                                                className="w-full bg-transparent border-2 border-emerald-500/40 rounded-xl px-4 py-2.5 font-black text-slate-800 dark:text-slate-100 text-sm focus:border-emerald-600 outline-none cursor-pointer"
                                            >
                                                {rawMatrix.slice(0, 15).map((row, idx) => {
                                                    const rowCells = Array.isArray(row) ? row.filter(c => c !== undefined && c !== null && c !== '').join(' | ') : '';
                                                    return (
                                                        <option key={idx} value={idx} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                                                            {headerMode === 'merged_two_rows'
                                                                ? `Dòng ${idx + 1} & ${idx + 2}: ${rowCells ? (rowCells.length > 55 ? rowCells.substring(0, 55) + '...' : rowCells) : '(Dòng trống)'}`
                                                                : `Dòng ${idx + 1}: ${rowCells ? (rowCells.length > 60 ? rowCells.substring(0, 60) + '...' : rowCells) : '(Dòng trống)'}`}
                                                        </option>
                                                    );
                                                })}
                                            </select>
                                        </div>
                                        <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                                            📊 Tải được: <span className="text-emerald-600 dark:text-emerald-400 font-black">{fileData.length}</span> dòng dữ liệu
                                        </div>
                                    </div>

                                    {/* Interactive Sheet Preview Table */}
                                    {showSheetPreview && (
                                        <div className="mt-4 p-3 bg-transparent rounded-xl border border-slate-300 dark:border-slate-800 overflow-x-auto max-h-72 custom-scrollbar">
                                            <p className="text-[11px] font-black text-slate-600 dark:text-slate-400 uppercase mb-2 tracking-wider">
                                                Bấm vào một dòng bên dưới để chọn làm dòng tiêu đề:
                                            </p>
                                            <table className="w-full text-left text-xs border-collapse">
                                                <thead>
                                                    <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-black">
                                                        <th className="py-2 px-3 border-b border-slate-300 dark:border-slate-700 w-24">Vị trí</th>
                                                        <th className="py-2 px-3 border-b border-slate-300 dark:border-slate-700">Nội dung dòng</th>
                                                        <th className="py-2 px-3 border-b border-slate-300 dark:border-slate-700 w-36 text-right">Trạng thái</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                                    {rawMatrix.slice(0, 12).map((row, rIdx) => {
                                                        const isHeader1 = rIdx === headerRowIndex;
                                                        const isHeader2 = headerMode === 'merged_two_rows' && rIdx === headerRowIndex + 1;
                                                        const isBefore = rIdx < headerRowIndex;
                                                        return (
                                                            <tr
                                                                key={rIdx}
                                                                onClick={() => applyHeaderRow(rawMatrix, rIdx, headerMode)}
                                                                className={cn(
                                                                    "cursor-pointer transition-colors",
                                                                    isHeader1
                                                                        ? "bg-emerald-500/15 dark:bg-emerald-500/25 font-bold"
                                                                        : isHeader2
                                                                            ? "bg-blue-500/15 dark:bg-blue-500/25 font-bold"
                                                                            : isBefore
                                                                                ? "opacity-50 hover:bg-slate-100 dark:hover:bg-slate-800/50"
                                                                                : "hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30"
                                                                )}
                                                            >
                                                                <td className="py-2.5 px-3">
                                                                    <span className={cn(
                                                                        "px-2 py-0.5 rounded text-[11px] font-black",
                                                                        isHeader1
                                                                            ? "bg-emerald-600 text-white"
                                                                            : isHeader2
                                                                                ? "bg-blue-600 text-white"
                                                                                : "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                                                                    )}>
                                                                        Dòng {rIdx + 1}
                                                                    </span>
                                                                </td>
                                                                <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300 max-w-xl truncate font-semibold">
                                                                    {Array.isArray(row) ? row.filter(c => c !== undefined && c !== null && c !== '').join('  |  ') : '(Trống)'}
                                                                </td>
                                                                <td className="py-2.5 px-3 text-right">
                                                                    {isHeader1 ? (
                                                                        <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-600 dark:text-emerald-400">
                                                                            <Check size={14} /> TIÊU ĐỀ 1
                                                                        </span>
                                                                    ) : isHeader2 ? (
                                                                        <span className="inline-flex items-center gap-1 text-[11px] font-black text-blue-600 dark:text-blue-400">
                                                                            <Check size={14} /> TIÊU ĐỀ 2 (CHI TIẾT)
                                                                        </span>
                                                                    ) : isBefore ? (
                                                                        <span className="text-[10px] text-slate-400 font-bold">
                                                                            Bỏ qua
                                                                        </span>
                                                                    ) : (
                                                                        <span className="text-[10px] text-slate-400 font-bold hover:text-emerald-600">
                                                                            Chọn làm đầu
                                                                        </span>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-5">
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="px-2 py-0.5 rounded-md bg-slate-800 dark:bg-slate-700 text-white text-[10px] font-black uppercase tracking-wider">Bước 2</span>
                                        <span className="text-xs font-black text-slate-700 dark:text-slate-200 uppercase">Khớp Các Cột Cần Nhập</span>
                                    </div>

                                    {/* Cột Mã hàng */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center p-4 bg-transparent rounded-2xl border border-slate-300 dark:border-slate-800">
                                        <div>
                                            <label className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase block mb-1">Cột Mã Hàng / Mã SP</label>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Dùng để so khớp chính xác mã với sản phẩm trong kho.</p>
                                            {mapping.code && fileData[0] && (
                                                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1 font-bold truncate">
                                                    Ví dụ dòng 1: "{fileData[0][mapping.code] || '(Trống)'}"
                                                </p>
                                            )}
                                        </div>
                                        <select
                                            value={mapping.code}
                                            onChange={(e) => setMapping({ ...mapping, code: e.target.value })}
                                            className="w-full bg-transparent border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-3 font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500 transition-all text-sm cursor-pointer"
                                        >
                                            <option value="" className="bg-white dark:bg-slate-900">-- Bỏ qua / Không chọn --</option>
                                            {headers.map(h => <option key={h} value={h} className="bg-white dark:bg-slate-900">{h}</option>)}
                                        </select>
                                    </div>

                                    {/* Cột Tên hàng */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center p-4 bg-transparent rounded-2xl border border-slate-300 dark:border-slate-800">
                                        <div>
                                            <label className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase block mb-1">Cột Tên Sản Phẩm</label>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Dùng để so khớp theo tên khi mã không trùng khớp.</p>
                                            {mapping.name && fileData[0] && (
                                                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1 font-bold truncate">
                                                    Ví dụ dòng 1: "{fileData[0][mapping.name] || '(Trống)'}"
                                                </p>
                                            )}
                                        </div>
                                        <select
                                            value={mapping.name}
                                            onChange={(e) => setMapping({ ...mapping, name: e.target.value })}
                                            className="w-full bg-transparent border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-3 font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500 transition-all text-sm cursor-pointer"
                                        >
                                            <option value="" className="bg-white dark:bg-slate-900">-- Bỏ qua / Không chọn --</option>
                                            {headers.map(h => <option key={h} value={h} className="bg-white dark:bg-slate-900">{h}</option>)}
                                        </select>
                                    </div>

                                    {/* Cột Tồn kho */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center p-4 bg-transparent rounded-2xl border border-slate-300 dark:border-slate-800">
                                        <div>
                                            <label className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase block mb-1">Cột Tồn Kho / Số Lượng <span className="text-rose-500">*</span></label>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Số lượng tồn kho theo sổ sách hoặc file kế toán.</p>
                                            {mapping.stock && fileData[0] && (
                                                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1 font-bold truncate">
                                                    Ví dụ dòng 1: "{fileData[0][mapping.stock] || '0'}"
                                                </p>
                                            )}
                                        </div>
                                        <select
                                            value={mapping.stock}
                                            onChange={(e) => setMapping({ ...mapping, stock: e.target.value })}
                                            className="w-full bg-transparent border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-3 font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500 transition-all text-sm cursor-pointer"
                                        >
                                            <option value="" className="bg-white dark:bg-slate-900">-- Chọn cột tồn kho --</option>
                                            {headers.map(h => <option key={h} value={h} className="bg-white dark:bg-slate-900">{h}</option>)}
                                        </select>
                                    </div>

                                    {/* Cột Đơn vị tính (Tùy chọn) */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center p-4 bg-transparent rounded-2xl border border-slate-300 dark:border-slate-800">
                                        <div>
                                            <label className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase block mb-1">Cột Đơn Vị Tính (ĐVT)</label>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Đơn vị tính trong file đối chiếu (chỉ hiển thị tham khảo, hệ thống luôn giữ nguyên ĐVT gốc của phần mềm, không thay đổi ĐVT).</p>
                                            {mapping.unit && fileData[0] && (
                                                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1 font-bold truncate">
                                                    Ví dụ dòng 1: "{fileData[0][mapping.unit] || '(Trống)'}"
                                                </p>
                                            )}
                                        </div>
                                        <select
                                            value={mapping.unit}
                                            onChange={(e) => setMapping({ ...mapping, unit: e.target.value })}
                                            className="w-full bg-transparent border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-3 font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500 transition-all text-sm cursor-pointer"
                                        >
                                            <option value="" className="bg-white dark:bg-slate-900">-- Bỏ qua / Không chọn --</option>
                                            {headers.map(h => <option key={h} value={h} className="bg-white dark:bg-slate-900">{h}</option>)}
                                        </select>
                                    </div>
                                </div>

                                <div className="mt-8 flex justify-end gap-3">
                                    <button
                                        onClick={() => setStep(1)}
                                        className="px-6 py-3.5 bg-transparent border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer"
                                    >
                                        Chọn file khác
                                    </button>
                                    <motion.button
                                        whileTap={{ scale: 0.97 }}
                                        onClick={startMatching}
                                        className="px-8 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-emerald-600/20 cursor-pointer"
                                    >
                                        <span>Bắt đầu đối soát</span>
                                        <ArrowRight size={16} />
                                    </motion.button>
                                </div>
                            </div>
                        )}

                        {/* STEP 3: PRE-CHECK & AUDIT PREVIEW */}
                        {step === 3 && (
                            <div className="space-y-6">
                                {/* Top KPI Statistics */}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                                    {/* Tổng bản ghi */}
                                    <div className="bg-transparent p-5 rounded-2xl border border-slate-300 dark:border-slate-800 shadow-sm">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl flex items-center justify-center border border-slate-300 dark:border-slate-700">
                                                <Layers size={20} />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">{uploadedFileName?.startsWith('MISA_AMIS') ? 'Tổng Dòng MISA' : 'Tổng Dòng Excel'}</p>
                                                <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums">{stats.total}</p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Đã khớp mã */}
                                    <div className="bg-transparent p-5 rounded-2xl border border-emerald-300 dark:border-emerald-900 shadow-sm">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-400 rounded-xl flex items-center justify-center border border-emerald-300 dark:border-emerald-500/30">
                                                <CheckCircle2 size={20} />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black text-emerald-800 dark:text-emerald-400 uppercase tracking-wider">Đã Khớp Mã ({stats.total ? Math.round((stats.matched / stats.total) * 100) : 0}%)</p>
                                                <p className="text-xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums">{stats.matched}</p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Chưa khớp mã */}
                                    <div className={cn(
                                        "bg-transparent p-5 rounded-2xl border shadow-sm",
                                        stats.unmatched > 0 ? "border-rose-300 dark:border-rose-900" : "border-slate-300 dark:border-slate-800"
                                    )}>
                                        <div className="flex items-center gap-3">
                                            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center border", stats.unmatched > 0 ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-400 border-rose-300" : "bg-slate-100 text-slate-400 border-slate-300")}>
                                                <AlertCircle size={20} />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">Chưa Khớp Mã</p>
                                                <p className={cn("text-xl font-black tabular-nums", stats.unmatched > 0 ? "text-rose-700 dark:text-rose-400 font-black" : "text-slate-900 dark:text-white")}>
                                                    {stats.unmatched}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Lệch tồn */}
                                    <div className="bg-transparent p-5 rounded-2xl border border-amber-300 dark:border-amber-900 shadow-sm">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-400 rounded-xl flex items-center justify-center border border-amber-300 dark:border-amber-500/30">
                                                <AlertTriangle size={20} />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black text-amber-800 dark:text-amber-400 uppercase tracking-wider">Lệch Tồn Kho</p>
                                                <p className="text-xl font-black text-amber-800 dark:text-amber-400 tabular-nums">{stats.discrepancy}</p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Lệch giá trị */}
                                    <div className="bg-transparent p-5 rounded-2xl border border-slate-300 dark:border-slate-800 shadow-sm relative overflow-hidden">
                                        <div className="flex items-center gap-3 relative z-10">
                                            <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-center justify-center text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
                                                <Calculator size={20} />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">Lệch Trị Giá</p>
                                                <p className={cn("text-base font-black tabular-nums", stats.discrepancyValue >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400")}>
                                                    {stats.discrepancyValue > 0 ? '+' : ''}{(stats.discrepancyValue || 0).toLocaleString()}đ
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* MISA Metadata Summary Banner (Kho & Ngày chốt) */}
                                {misaMeta && (
                                    <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/40 rounded-2xl text-xs font-bold text-blue-900 dark:text-blue-200">
                                        <div className="flex flex-wrap items-center gap-3">
                                            <div className="flex items-center gap-2">
                                                <span className="w-2 h-2 rounded-full bg-blue-500 " />
                                                <span className="text-blue-700 dark:text-blue-400 uppercase text-[10px] tracking-wider font-black">Nguồn:</span>
                                                <span className="font-extrabold text-blue-800 dark:text-blue-300">MISA AMIS Kế Toán (API)</span>
                                            </div>
                                            <div className="h-4 w-[1px] bg-blue-300 dark:bg-blue-800 hidden sm:block" />
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-slate-500 dark:text-slate-400 font-semibold">Kho đối soát:</span>
                                                <span className="px-2.5 py-0.5 rounded-lg bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-300 font-black">
                                                    {misaMeta.stock_name || misaMeta.stock_code || 'Tất cả các kho'}
                                                </span>
                                            </div>
                                            <div className="h-4 w-[1px] bg-blue-300 dark:bg-blue-800 hidden sm:block" />
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-slate-500 dark:text-slate-400 font-semibold">Chốt tồn đến ngày:</span>
                                                <span className="px-2.5 py-0.5 rounded-lg bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-300 font-black">
                                                    {misaMeta.to_date || 'Mới nhất'}
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setShowMisaModal(true)}
                                            className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                                        >
                                            <RefreshCw size={12} />
                                            <span>Chọn kho / ngày khác</span>
                                        </button>
                                    </div>
                                )}

                                {/* Filter Tabs & Search Bar */}
                                <div className="bg-transparent p-4 rounded-2xl border border-slate-300 dark:border-slate-800 shadow-sm flex flex-col xl:flex-row items-center justify-between gap-4">
                                    {/* Search Input */}
                                    <div className="relative flex-1 group w-full">
                                        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-600 dark:group-focus-within:text-emerald-400 transition-colors" />
                                        <input
                                            type="text"
                                            placeholder="Tìm kiếm sản phẩm trong bảng đối soát..."
                                            value={importSearch}
                                            onChange={(e) => setImportSearch(e.target.value)}
                                            className="w-full pl-11 pr-4 py-2.5 bg-transparent border border-slate-300 dark:border-slate-800 focus:border-emerald-500 rounded-xl outline-none font-bold text-sm text-slate-900 dark:text-white transition-all placeholder:text-slate-500"
                                        />
                                    </div>

                                    {/* Filter Segmented Control */}
                                    <div className="flex flex-wrap items-center gap-2 bg-transparent p-1.5 rounded-xl border border-slate-300 dark:border-slate-800">
                                        {[
                                            { id: 'all', label: `Tất cả (${stats.total})` },
                                            { id: 'matched', label: `🟢 Khớp mã (${stats.matched})` },
                                            { id: 'unmatched', label: `🔴 Chưa khớp (${stats.unmatched})` },
                                            { id: 'discrepancy', label: `🟡 Lệch tồn (${stats.discrepancy})` },
                                            { id: 'perfect', label: `✅ Cân bằng (${stats.perfect})` }
                                        ].map(f => (
                                            <button
                                                key={f.id}
                                                onClick={() => setImportFilter(f.id)}
                                                className={cn(
                                                    "px-3.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                                                    importFilter === f.id
                                                        ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md"
                                                        : "text-slate-700 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                                )}
                                            >
                                                {f.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Pre-Check Comparison Table */}
                                <div className="bg-transparent rounded-[2rem] border border-slate-300 dark:border-slate-800 shadow-sm overflow-hidden min-h-[500px] flex flex-col">
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead className="bg-transparent text-slate-800 dark:text-slate-200 border-b border-slate-300 dark:border-slate-800 text-xs">
                                                <tr>
                                                    <th className="px-6 py-4 uppercase font-black tracking-wider cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/40" onClick={() => setImportSort({ key: 'excelCode', direction: importSort.direction === 'asc' ? 'desc' : 'asc' })}>
                                                        Sản Phẩm (Từ File Excel)
                                                    </th>
                                                    <th className="px-6 py-4 uppercase font-black tracking-wider text-right cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/40" onClick={() => setImportSort({ key: 'posStock', direction: importSort.direction === 'asc' ? 'desc' : 'asc' })}>
                                                        Kho Thực Tế (POS)
                                                    </th>
                                                    <th className="px-6 py-4 uppercase font-black tracking-wider text-right cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/40" onClick={() => setImportSort({ key: 'excelStock', direction: importSort.direction === 'asc' ? 'desc' : 'asc' })}>
                                                        Kho Sổ Sách (Excel)
                                                    </th>
                                                    <th className="px-6 py-4 uppercase font-black tracking-wider text-right cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/40" onClick={() => setImportSort({ key: 'diff', direction: importSort.direction === 'asc' ? 'desc' : 'asc' })}>
                                                        Chênh lệch
                                                    </th>
                                                    <th className="px-6 py-4 uppercase font-black tracking-wider text-center">
                                                        Trạng Thái Khớp Mã & Xử Lý
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                                                {paginatedImportData.map((item) => {
                                                    const posStock = item.matchedProduct ? item.matchedProduct.stock : 0;
                                                    const diff = item.matchedProduct ? (posStock - item.excelStock) : 0;
                                                    const isMatched = item.status === 'matched';

                                                    return (
                                                        <tr key={item.id} className={cn(
                                                            "transition-colors",
                                                            !isMatched ? "bg-rose-50/40 dark:bg-rose-950/20" : "hover:bg-slate-100/50"
                                                        )}>
                                                            {/* Excel info */}
                                                            <td className="px-6 py-4">
                                                                <div className="flex flex-col">
                                                                    <span className="font-black text-slate-900 dark:text-slate-100 text-sm">{item.excelName || item.excelCode}</span>
                                                                    <div className="flex items-center gap-2 mt-1">
                                                                        <span className="text-[11px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700">
                                                                            Mã: {item.excelCode}
                                                                        </span>
                                                                        {item.excelPrice > 0 && (
                                                                            <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                                                                                Giá: {(item.excelPrice || 0).toLocaleString()}đ
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </td>

                                                            {/* Kho thực tế POS */}
                                                            <td className="px-6 py-4 text-right font-black tabular-nums">
                                                                {isMatched ? (
                                                                    <div className="flex flex-col items-end">
                                                                        <span className="text-base text-emerald-700 dark:text-emerald-400">{posStock}</span>
                                                                        <span className="text-[10px] text-slate-500 font-bold uppercase">{item.matchedProduct.unit || 'ĐVT'}</span>
                                                                    </div>
                                                                ) : (
                                                                    <span className="text-xs text-slate-400 italic">Chưa có</span>
                                                                )}
                                                            </td>

                                                            {/* Kho sổ sách Excel */}
                                                            <td className="px-6 py-4 text-right font-black tabular-nums text-blue-700 dark:text-blue-400">
                                                                <div className="flex flex-col items-end">
                                                                    <span className="text-base">{item.excelStock}</span>
                                                                    {item.excelUnit && (
                                                                        <span className="text-[10px] text-slate-500 font-bold uppercase">{item.excelUnit}</span>
                                                                    )}
                                                                    {isMatched && item.matchedProduct?.unit && item.excelUnit && item.matchedProduct.unit.trim().toLowerCase() !== item.excelUnit.trim().toLowerCase() && (
                                                                        <span
                                                                            className="inline-block text-[9px] font-black text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 px-1.5 py-0.5 rounded border border-amber-300 dark:border-amber-800 mt-1 whitespace-nowrap"
                                                                            title={`ĐVT file đối chiếu (${item.excelUnit}) khác ĐVT phần mềm (${item.matchedProduct.unit}). Phần mềm bảo lưu ĐVT gốc.`}
                                                                        >
                                                                            Khác ĐVT ({item.matchedProduct.unit} ≠ {item.excelUnit})
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </td>

                                                            {/* Chênh lệch */}
                                                            <td className="px-6 py-4 text-right font-black tabular-nums">
                                                                {isMatched ? (
                                                                    diff === 0 ? (
                                                                        <span className="text-slate-500 font-bold">0 (Cân bằng)</span>
                                                                    ) : diff > 0 ? (
                                                                        <span className="text-emerald-700 dark:text-emerald-400 font-black">+{diff} (Thừa)</span>
                                                                    ) : (
                                                                        <span className="text-rose-700 dark:text-rose-400 font-black">{diff} (Thiếu)</span>
                                                                    )
                                                                ) : (
                                                                    <span className="text-xs text-slate-400 font-mono">---</span>
                                                                )}
                                                            </td>

                                                            {/* Status / Actions */}
                                                            <td className="px-6 py-4 text-center">
                                                                {isMatched ? (
                                                                    <div className="flex items-center justify-between gap-3 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-900">
                                                                        <div className="flex items-center gap-2 text-left truncate">
                                                                            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                                                                            <div className="truncate">
                                                                                <p className="text-xs font-black text-slate-900 dark:text-slate-100 truncate">{item.matchedProduct.name}</p>
                                                                                <p className="text-[10px] text-slate-500 font-mono">{item.matchedProduct.code || 'Mã POS'}</p>
                                                                            </div>
                                                                        </div>
                                                                        <button
                                                                            onClick={() => {
                                                                                setSelectedMatchDataId(item.id);
                                                                                setShowMatchModal(true);
                                                                            }}
                                                                            className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 rounded-lg transition-all shrink-0 cursor-pointer"
                                                                            title="Chọn sản phẩm khác để ghép"
                                                                        >
                                                                            <RefreshCw size={13} />
                                                                        </button>
                                                                    </div>
                                                                ) : (
                                                                    <motion.button
                                                                        whileTap={{ scale: 0.98 }}
                                                                        onClick={() => {
                                                                            setSelectedMatchDataId(item.id);
                                                                            setShowMatchModal(true);
                                                                        }}
                                                                        className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer"
                                                                    >
                                                                        <CornerDownRight size={14} />
                                                                        <span>Ghép Mã Thủ Công</span>
                                                                    </motion.button>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>

                                    {paginatedImportData.length === 0 && (
                                        <div className="flex-1 flex flex-col items-center justify-center py-20 text-slate-400">
                                            <Search size={40} className="mb-3 opacity-30 " />
                                            <p className="font-black uppercase tracking-widest text-sm">Không có dữ liệu thỏa điều kiện lọc</p>
                                        </div>
                                    )}

                                    {/* Pagination */}
                                    <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                                        <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                                            Hiển thị {Math.min(filteredImportData.length, (importPage - 1) * importItemsPerPage + 1)} - {Math.min(filteredImportData.length, importPage * importItemsPerPage)} trong {filteredImportData.length} dòng
                                        </p>
                                        <div className="flex items-center gap-2">
                                            <button
                                                disabled={importPage === 1}
                                                onClick={() => setImportPage(importPage - 1)}
                                                className="px-4 py-2 bg-transparent border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs disabled:opacity-30 cursor-pointer"
                                            >
                                                Trang trước
                                            </button>
                                            <span className="text-xs font-black text-slate-900 dark:text-white px-2">
                                                Trang {importPage} / {Math.max(1, Math.ceil(filteredImportData.length / importItemsPerPage))}
                                            </span>
                                            <button
                                                disabled={importPage >= Math.ceil(filteredImportData.length / importItemsPerPage)}
                                                onClick={() => setImportPage(importPage + 1)}
                                                className="px-4 py-2 bg-transparent border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs disabled:opacity-30 cursor-pointer"
                                            >
                                                Trang sau
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Modal Ghép Mã Thủ Công */}
            <AnimatePresence>
                {showMatchModal && createPortal(
                    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => { setShowMatchModal(false); setSelectedMatchDataId(null); }}
                            className="fixed inset-0 bg-slate-900/60 "
                        />
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden relative z-10 p-6 md:p-8"
                        >
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 bg-rose-50 dark:bg-rose-950/60 text-rose-600 rounded-2xl flex items-center justify-center">
                                        <Search size={24} />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-black text-slate-900 dark:text-slate-100 leading-tight">Ghép Sản Phẩm Thủ Công</h3>
                                        <p className="text-xs text-slate-400 mt-1">
                                            {uploadedFileName?.startsWith('MISA_AMIS') ? 'Mục MISA' : 'Dòng Excel'}: <span className="text-rose-500 font-bold">{matchedData.find(i => i.id === selectedMatchDataId)?.excelName || matchedData.find(i => i.id === selectedMatchDataId)?.excelCode}</span>
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => { setShowMatchModal(false); setSelectedMatchDataId(null); }}
                                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 rounded-xl transition-all"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="space-y-6">
                                <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-700">
                                    <label className="text-xs font-black text-slate-700 dark:text-slate-200 uppercase block mb-2">Chọn sản phẩm từ danh mục hệ thống</label>
                                    <SearchableSelect
                                        options={products}
                                        displayValue={(p) => `${p.name} (${p.code || 'Mã: N/A'}) - Tồn: ${p.stock || 0}`}
                                        valueKey="id"
                                        onChange={(val) => {
                                            const product = products.find(p => p.id === val);
                                            if (product) handleManualMatch(product);
                                        }}
                                        placeholder="Gõ tìm theo tên, mã hoặc hoạt chất..."
                                        className="!bg-white dark:!bg-slate-800 !rounded-xl !py-3 !px-4 !border !border-slate-200 dark:!border-slate-600"
                                    />
                                </div>

                                <div className="p-4 bg-blue-50/60 dark:bg-blue-950/40 rounded-2xl border border-blue-100 dark:border-blue-900/60 flex items-start gap-3">
                                    <AlertCircle size={18} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                                    <p className="text-xs text-blue-700 dark:text-blue-300 font-medium leading-relaxed">
                                        Khi chọn sản phẩm, dòng dữ liệu từ Excel sẽ được gán với sản phẩm tương ứng trong kho POS để tiến hành đối soát và lưu vào sổ kế toán.
                                    </p>
                                </div>
                            </div>
                        </motion.div>
                    </div>,
                    document.body
                )}
            </AnimatePresence>

            {/* Quick Audit Popout */}
            {isAuditOpen && auditProduct && createPortal(
                <QuickAuditPopout
                    product={auditProduct}
                    isOpen={isAuditOpen}
                    coordinates={auditCoords}
                    onClose={() => {
                        setIsAuditOpen(false);
                        setAuditProduct(null);
                    }}
                    onSave={handleQuickAuditSave}
                />,
                document.body
            )}

            {/* Accounting Inventory User Guide Modal */}
            {typeof document !== 'undefined' && createPortal(
                <AnimatePresence>
                    {showGuideModal && (
                        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 ">
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-8 max-w-3xl w-full shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
                            >
                                <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-300 dark:border-emerald-500/30">
                                            <BookOpen size={20} />
                                        </div>
                                        <div>
                                            <h3 className="text-base md:text-lg font-black text-slate-900 dark:text-white uppercase">
                                                Hướng Dẫn Sử Dụng Sổ Kế Toán & Đối Soát Kho
                                            </h3>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
                                                Đối soát chênh lệch giữa Kho thực tế (POS) và Kho sổ sách (Kế toán)
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowGuideModal(false)}
                                        className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
                                    >
                                        <X size={20} />
                                    </button>
                                </div>

                                <div className="overflow-y-auto space-y-6 py-4 pr-1 text-xs text-slate-700 dark:text-slate-300 font-medium">
                                    {/* 1. Quy trình đối soát Excel */}
                                    <div className="space-y-3">
                                        <h4 className="font-black text-sm uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                                            <Upload size={16} />
                                            <span>1. Quy Trình Đối Soát File Excel (3 Bước)</span>
                                        </h4>

                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                            <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                                                <div className="font-black text-slate-900 dark:text-white mb-1 flex items-center gap-1.5 text-[11px] uppercase">
                                                    <span className="w-5 h-5 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-[10px] font-black">1</span>
                                                    <span>Tải File Excel Lên</span>
                                                </div>
                                                <p className="text-slate-600 dark:text-slate-400 leading-relaxed text-[11px]">
                                                    Nhấn <strong>"Đối Soát Excel Mới"</strong> và tải lên bảng cân đối tồn kho xuất từ phần mềm kế toán (MISA, Fast, v.v.).
                                                </p>
                                            </div>

                                            <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                                                <div className="font-black text-slate-900 dark:text-white mb-1 flex items-center gap-1.5 text-[11px] uppercase">
                                                    <span className="w-5 h-5 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-[10px] font-black">2</span>
                                                    <span>Ghép Cột (Mapping)</span>
                                                </div>
                                                <p className="text-slate-600 dark:text-slate-400 leading-relaxed text-[11px]">
                                                    Chọn đúng các cột: <em>Mã hàng, Tên hàng, Số lượng tồn, Đơn giá hoặc Thành tiền</em>. Hệ thống sẽ tự nhớ cấu hình này cho lần sau.
                                                </p>
                                            </div>

                                            <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                                                <div className="font-black text-slate-900 dark:text-white mb-1 flex items-center gap-1.5 text-[11px] uppercase">
                                                    <span className="w-5 h-5 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-[10px] font-black">3</span>
                                                    <span>Xem Lệch & Cập Nhật</span>
                                                </div>
                                                <p className="text-slate-600 dark:text-slate-400 leading-relaxed text-[11px]">
                                                    Xem bảng đối chiếu so sánh tồn & giá trị. Bấm <strong>"Cập Nhật Vào Hệ Thống"</strong> để lưu số liệu kế toán vào sổ.
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* 2. Ý nghĩa bảng so sánh đối soát */}
                                    <div className="space-y-3">
                                        <h4 className="font-black text-sm uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                                            <Scale size={16} />
                                            <span>2. Ý Nghĩa Các Cột & Chỉ Số Đối Soát</span>
                                        </h4>

                                        <div className="space-y-2">
                                            <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex items-start gap-3">
                                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                                                <div>
                                                    <strong className="text-slate-900 dark:text-white">Tồn thực tế (Kho POS) vs Tồn sổ sách (Kế toán):</strong>
                                                    <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                                                        Phản ánh số lượng thực có trên quầy bán hàng so với số lượng ghi nhận trên sổ kế toán. Cột <em>Chênh Lệch</em> sẽ cảnh báo thừa (+) hoặc thiếu (-).
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex items-start gap-3">
                                                <span className="w-2.5 h-2.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                                                <div>
                                                    <strong className="text-slate-900 dark:text-white">Giá Vốn POS vs Đơn Giá Kế Toán:</strong>
                                                    <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                                                        Giúp so sánh giá nhập bình quân thực tế và giá vốn được hạch toán trong phần mềm kế toán.
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex items-start gap-3">
                                                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                                                <div>
                                                    <strong className="text-slate-900 dark:text-white">Chỉnh sửa nhanh & Gán mã kế toán:</strong>
                                                    <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                                                        Click vào cột <em>Mã Kế Toán</em> để sửa mã trực tiếp. Bấm nút <strong>Sửa Nhanh</strong> để mở popout kiểm kê và cập nhật lại kho thực tế ngay tại chỗ.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* 3. Bộ lọc & Tiện ích */}
                                    <div className="p-4 rounded-2xl border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-2">
                                        <h4 className="font-black text-xs uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                                            <Lightbulb size={15} />
                                            <span>Mẹo Lọc Nhanh & Xuất Báo Cáo</span>
                                        </h4>
                                        <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-400 text-[11px] leading-relaxed">
                                            <li><strong>Bật "⚠️ Chỉ hàng lệch":</strong> Giúp bạn tập trung xử lý ngay những mặt hàng đang chênh lệch số lượng hoặc giá trị giữa 2 kho.</li>
                                            <li><strong>Bật "🏷️ Có mã kế toán":</strong> Lọc các sản phẩm đã được ánh xạ mã kế toán thành công.</li>
                                            <li><strong>Xuất Sổ Excel:</strong> Nhấn "Xuất Sổ Excel" để xuất toàn bộ dữ liệu đối soát ra file Excel chuyên nghiệp gửi kế toán trưởng hoặc kiểm toán.</li>
                                        </ul>
                                    </div>
                                </div>

                                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end shrink-0">
                                    <button
                                        onClick={() => setShowGuideModal(false)}
                                        className="px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-500/20 cursor-pointer"
                                    >
                                        Đã Hiểu & Đóng
                                    </button>
                                </div>
                            </motion.div>
                        </div>
                    )}
                </AnimatePresence>,
                document.body
            )}

            {/* MISA Sync Modal */}
            <MisaSyncModal
                isOpen={showMisaModal}
                onClose={() => setShowMisaModal(false)}
                onSyncSuccess={startMatchingFromMisa}
            />
        </div>
    );
}
