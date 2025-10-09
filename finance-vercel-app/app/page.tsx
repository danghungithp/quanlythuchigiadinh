import React, { useState, useEffect, useMemo } from 'react';
import { DollarSign, BarChart2, TrendingUp, Zap, PiggyBank, Briefcase, PlusCircle, MinusCircle, User, LogOut, ArrowUpRight, ArrowDownRight, Trash2, Mail, Lock, Search, Filter, ShoppingCart, Loader } from 'lucide-react';

// === MOCK CONNECTION INFO (Sẽ được thay thế bằng .env.local trong Next.js) ===
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent";
const GEMINI_API_URL_GROUNDED = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent";
const apiKey = ""; // API Key sẽ được Vercel cung cấp qua biến môi trường

const VOUCHER_API_URL = "https://api.accesstrade.vn/v1/offers_informations";
const VOUCHER_AUTH_TOKEN = "Token TGHFVZbSBxPoAF-4_al6NU-h47fzcvyQ"; 
const TIKTOK_PRODUCT_API = "https://api.accesstrade.vn/v2/tiktokshop_product_feeds";

// Connection string MongoDB (Ghi chú để bạn dùng trong Next.js API Routes): 
// mongodb+srv://danghungithp:Danghungit@85@cluster-marketingdata.o55ox.mongodb.net/?retryWrites=true&w=majority&appName=Cluster-marketingdata

const LS_TRANSACTIONS_KEY = 'finance_transactions_json';
const LS_INVESTMENTS_KEY = 'finance_investments_json';

// === DỮ LIỆU MOCK KHỞI TẠO (Fallback, Dates are ISO Strings for JSON compatibility) ===
const MOCK_TRANSACTIONS = [
    { id: 't1', type: 'income', category: 'Lương', amount: 30000000, description: 'Lương tháng 10', date: new Date(new Date().setDate(5)).toISOString() },
    { id: 't2', type: 'expense', category: 'Nhà ở', amount: 5000000, description: 'Tiền thuê nhà', date: new Date(new Date().setDate(7)).toISOString() },
    { id: 't3', type: 'expense', category: 'Ăn uống', amount: 1500000, description: 'Chi tiêu ăn uống tuần', date: new Date().toISOString() },
    { id: 't4', type: 'income', category: 'Thu nhập phụ', amount: 5000000, description: 'Dự án freelance', date: new Date(new Date().setDate(20)).toISOString() },
];

const MOCK_INVESTMENTS = [
    { id: 'i1', ticker: 'FPT', type: 'Cổ phiếu', purchasePrice: 100000, currentPrice: 105000, shares: 100, dateAcquired: new Date(new Date().setMonth(new Date().getMonth() - 6)).toISOString() },
    { id: 'i2', ticker: 'BTC', type: 'Crypto', purchasePrice: 600000000, currentPrice: 650000000, shares: 0.1, dateAcquired: new Date(new Date().setMonth(new Date().getMonth() - 3)).toISOString() },
];

// Hàm lấy dữ liệu khởi tạo từ Local Storage hoặc Fallback
const getInitialData = (key, fallbackData) => {
    if (typeof window !== 'undefined') {
        const storedData = localStorage.getItem(key);
        if (storedData) {
            try {
                const parsedData = JSON.parse(storedData);
                // Convert ISO strings back to Date objects for application logic
                return parsedData.map(item => ({
                    ...item, 
                    date: new Date(item.date),
                    ...(item.dateAcquired && { dateAcquired: new Date(item.dateAcquired) })
                }));
            } catch (e) {
                console.error("Error parsing stored data:", e);
                localStorage.removeItem(key);
            }
        }
    }
    // Convert fallback dates (which are ISO strings) to Date objects for initial state
    return fallbackData.map(item => ({
        ...item, 
        date: new Date(item.date),
        ...(item.dateAcquired && { dateAcquired: new Date(item.dateAcquired) })
    }));
};


// =======================================================
// === CÁC HÀM TIỆN ÍCH DỮ LIỆU (Giữ nguyên) ===
// =======================================================

const formatCurrency = (amount) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
};

// ... Các hàm tiện ích về ngày tháng (getStartOfWeek, getStartOfMonth,...)
const getStartOfWeek = (date) => { const d = new Date(date); const day = d.getDay(); const diff = d.getDate() - day + (day === 0 ? 0 : 7); const startOfWeek = new Date(d.setDate(diff - 6)); startOfWeek.setHours(0, 0, 0, 0); return startOfWeek; };
const getStartOfMonth = (date) => { const d = new Date(date); return new Date(d.getFullYear(), d.getMonth(), 1); };
const getStartOfQuarter = (date) => { const d = new Date(date); const quarter = Math.floor(d.getMonth() / 3); return new Date(d.getFullYear(), quarter * 3, 1); };
const getStartOfYear = (date) => { const d = new Date(date); return new Date(d.getFullYear(), 0, 1); };

const analyzeTransactions = (transactions, startDate, endDate) => {
    // Note: dates in state are Date objects
    const filtered = transactions.filter(t => t.date >= startDate && t.date <= endDate); 
    
    return filtered.reduce((acc, t) => {
        const amount = t.amount || 0;
        if (t.type === 'income') {
            acc.totalIncome += amount;
        } else if (t.type === 'expense') {
            acc.totalExpense += amount;
        }
        return acc;
    }, { totalIncome: 0, totalExpense: 0 });
};

const calculatePortfolioROI = (investments) => {
    if (!investments || investments.length === 0) return 0;

    let totalCost = 0;
    let currentValue = 0;

    investments.forEach(inv => {
        const shares = inv.shares || 0;
        const purchasePrice = inv.purchasePrice || 0;
        const currentPrice = inv.currentPrice || 0;

        totalCost += shares * purchasePrice;
        currentValue += shares * currentPrice;
    });

    if (totalCost === 0) return 0;
    
    return ((currentValue - totalCost) / totalCost) * 100;
};

// Hàm gọi API Gemini (Giữ nguyên)
const callGeminiApi = async (userPrompt, systemInstruction, useGrounding = false, isJson = false) => {
    // Trong Next.js thực tế, bạn NÊN gọi API này từ Next.js API Route để giấu key.
    try {
        const apiUrl = useGrounding ? GEMINI_API_URL_GROUNDED : GEMINI_API_URL;
        
        const payload = {
            contents: [{ parts: [{ text: userPrompt }] }],
            systemInstruction: { parts: [{ text: systemInstruction }] },
            ...(useGrounding && { tools: [{ "google_search": {} }] }),
            ...(isJson && { 
                generationConfig: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: "OBJECT",
                        properties: {
                            sentiment: { type: "STRING", description: "Tình cảm tổng thể: Tích cực, Trung lập, hoặc Tiêu cực." },
                            pros: { type: "ARRAY", items: { type: "STRING" }, description: "3 Điểm mạnh tiềm năng." },
                            cons: { type: "ARRAY", items: { type: "STRING" }, description: "3 Điểm yếu tiềm năng." }
                        },
                        propertyOrdering: ["sentiment", "pros", "cons"]
                    }
                }
            })
        };

        let response;
        for (let i = 0; i < 3; i++) { 
            response = await fetch(`${apiUrl}?key=${apiKey}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (response.ok) break;
            await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
        }

        if (!response || !response.ok) {
            throw new Error(`API call failed with status: ${response.status}`);
        }

        const result = await response.json();
        const candidate = result.candidates?.[0];
        
        if (candidate && candidate.content?.parts?.[0]?.text) {
             if (isJson) {
                try {
                    return JSON.parse(candidate.content.parts[0].text);
                } catch (e) {
                    console.error("Lỗi phân tích JSON từ AI:", e);
                    return { error: `Lỗi phân tích JSON: ${candidate.content.parts[0].text}` };
                }
            }
            return candidate.content.parts[0].text;
        } else {
            throw new Error("Không nhận được nội dung phản hồi từ AI.");
        }

    } catch (error) {
        console.error("Lỗi gọi Gemini API:", error);
        return { error: `Lỗi: Không thể lấy gợi ý từ AI. Vui lòng thử lại. (Mô phỏng lỗi: Cần thiết lập API Key trong Next.js .env.local)` };
    } 
};


// =======================================================
// === APP CHÍNH (React Component) ===
// =======================================================

const App = () => {
    // --- Mock Auth State ---
    const [userId, setUserId] = useState(null);
    const [userEmail, setUserEmail] = useState('Tài khoản Tạm thời'); 
    const [isAnonymous, setIsAnonymous] = useState(true);
    const [isAuthReady, setIsAuthReady] = useState(true);
    const [showAuthForm, setShowAuthForm] = useState(false); 
    
    // --- State cho Home Page Data ---
    const [vouchers, setVouchers] = useState([]);
    const [marketNews, setMarketNews] = useState('Đang tải...');
    const [homeLoading, setHomeLoading] = useState(false);
    const [voucherFilters, setVoucherFilters] = useState({
        domain: 'all', category: 'all', freeShipping: false, hotDeal: false,
    });
    const [availableDomains, setAvailableDomains] = useState([]);
    const [availableCategories, setAvailableCategories] = useState([]);

    // --- Data State (Using JSON/Local Storage for persistence mock) ---
    const [transactions, setTransactions] = useState(() => getInitialData(LS_TRANSACTIONS_KEY, MOCK_TRANSACTIONS));
    const [investments, setInvestments] = useState(() => getInitialData(LS_INVESTMENTS_KEY, MOCK_INVESTMENTS));
    
    // --- UI/Form State ---
    const [activeTab, setActiveTab] = useState('dashboard'); 
    const [transactionForm, setTransactionForm] = useState({ type: 'expense', category: 'Ăn uống', amount: '', description: '', date: new Date().toISOString().substring(0, 10) });
    const [investmentForm, setInvestmentForm] = useState({ ticker: '', type: 'Cổ phiếu', purchasePrice: '', currentPrice: '', shares: '', dateAcquired: new Date().toISOString().substring(0, 10) });
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');
    const [modal, setModal] = useState({ show: false, title: '', body: '', onConfirm: () => {} });

    // --- AI State ---
    const [aiInvestmentSuggestion, setAiInvestmentSuggestion] = useState('');
    const [aiSavingSuggestion, setAiSavingSuggestion] = useState('');
    const [aiLoading, setAiLoading] = useState(false);
    
    // --- Shopping State ---
    const [searchQuery, setSearchQuery] = useState('dép');
    const [searchKeywords, setSearchKeywords] = useState('dép');
    const [tiktokProducts, setTiktokProducts] = useState([]);
    const [isSearching, setIsSearching] = useState(false);
    const [productSort, setProductSort] = useState('price_asc'); // price_asc, price_desc, commission_desc
    const [aiReviewAnalysis, setAiReviewAnalysis] = useState(null);
    const [aiTrendingProducts, setAiTrendingProducts] = useState(''); // NEW STATE: For trending products list
    const [isAiTrendingLoading, setIsAiTrendingLoading] = useState(false); // NEW STATE: For trending products loading

    // --- Hằng số ---
    const expenseCategories = ['Ăn uống', 'Nhà ở', 'Đi lại', 'Học tập', 'Giải trí', 'Sức khỏe', 'Khác'];
    const incomeCategories = ['Lương', 'Thu nhập phụ', 'Quà tặng', 'Lãi/Cổ tức', 'Khác'];
    const investmentTypes = ['Cổ phiếu', 'Trái phiếu', 'Bất động sản', 'Vàng', 'Quỹ/ETF'];

    // --- Persistence: Save to JSON (Local Storage) on state change ---
    useEffect(() => {
        const serializedTransactions = transactions.map(t => ({
            ...t,
            date: t.date.toISOString() // Convert Date back to ISO string for JSON
        }));
        localStorage.setItem(LS_TRANSACTIONS_KEY, JSON.stringify(serializedTransactions));
    }, [transactions]);

    useEffect(() => {
        const serializedInvestments = investments.map(i => ({
            ...i,
            dateAcquired: i.dateAcquired.toISOString(), // Convert Date back to ISO string for JSON
        }));
        localStorage.setItem(LS_INVESTMENTS_KEY, JSON.stringify(serializedInvestments));
    }, [investments]);
    
    // --- Mock Auth Functions ---
    const handleAuthAction = (email, password, isRegistering) => {
        setLoading(true);
        // MOCK: Giả lập đăng nhập thành công
        setTimeout(() => {
            setUserId(crypto.randomUUID()); // MOCK User ID
            setIsAnonymous(false);
            setUserEmail(email);
            setShowAuthForm(false);
            setMessage(isRegistering ? "Đăng ký thành công! (Mock)" : "Đăng nhập thành công! (Mock)");
            setLoading(false);
        }, 800);
    };
    
    const handleLogout = () => {
        setLoading(true);
        // MOCK: Đăng xuất về trạng thái Tạm thời
        setTimeout(() => {
            setUserId(null);
            setIsAnonymous(true);
            setUserEmail('Tài khoản Tạm thời');
            setMessage("Đăng xuất thành công. Đã chuyển sang tài khoản Tạm thời.");
            setLoading(false);
        }, 800);
    };


    // --- Fetch Vouchers and Market Data (Giữ nguyên) ---
    useEffect(() => {
        fetchVouchers();
        fetchMarketOverview();
    }, []); 
    
    useEffect(() => {
        if(activeTab === 'shopping') {
            fetchTiktokProducts(searchKeywords);
            getAiTrendingSuggestion(); // NEW: Fetch trending suggestions when keywords change
        }
    }, [activeTab, searchKeywords]);

    const fetchVouchers = async () => {
        setHomeLoading(true);
        
        // *Trong Next.js thực tế, bạn sẽ gọi API Route (/api/vouchers) ở đây*
        try {
            const response = await fetch(VOUCHER_API_URL, {
                method: 'GET',
                headers: {
                    'Authorization': VOUCHER_AUTH_TOKEN,
                    'Content-Type': 'application/json',
                },
            });

            if (!response.ok) throw new Error(`Lỗi tải mã giảm giá.`);
            const data = await response.json();
            
            if (data && Array.isArray(data.data)) {
                const domains = new Set();
                const categories = new Set();
                data.data.forEach(v => {
                    if (v.domain) domains.add(v.domain);
                    if (v.categories && v.categories.length > 0) {
                        v.categories.forEach(c => categories.add(c.category_name_show || c.category_name));
                    }
                });

                setAvailableDomains([...domains].sort());
                setAvailableCategories([...categories].sort());
                setVouchers(data.data);
            } else {
                setVouchers([]);
            }

        } catch (error) {
            console.error("Lỗi fetch vouchers:", error);
            setVouchers([]);
        } finally {
            setHomeLoading(false);
        }
    };
    
    const fetchMarketOverview = async () => {
        setMarketNews('Đang tìm kiếm thông tin thị trường tài chính mới nhất... (Sử dụng Google Search)');
        const systemPrompt = `Bạn là một chuyên gia tổng hợp tin tức tài chính. Nhiệm vụ của bạn là cung cấp một bản tóm tắt ngắn gọn và chuyên nghiệp về thị trường. 1. Sử dụng Google Search để tìm kiếm tin tức, giá cả hoặc xu hướng chính về thị trường Chứng khoán Việt Nam (VN-Index hoặc tin tức nổi bật), Giá vàng SJC, và thị trường Crypto (Bitcoin/Ethereum) trong 24 giờ qua. 2. Phân tích tin tức này và tổng hợp thành 3-4 gạch đầu dòng chuyên nghiệp. 3. Phản hồi phải bằng Tiếng Việt và không quá 200 từ.`;
        const userPrompt = `Tóm tắt tình hình thị trường Chứng khoán, Vàng, Crypto mới nhất.`;

        const result = await callGeminiApi(userPrompt, systemPrompt, true, false);
        setMarketNews(typeof result === 'string' ? result : result.error || 'Lỗi tải tin tức thị trường.');
    };

    const fetchTiktokProducts = async (keywords) => {
        setIsSearching(true);
        setTiktokProducts([]);
        
        // Cần URL-encode từ khóa
        const encodedKeywords = encodeURIComponent(keywords);
        const url = `${TIKTOK_PRODUCT_API}?sort_field=HIGH_COMMISSION_RATE&limit=20&title_keywords=${encodedKeywords}`;

        try {
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Authorization': VOUCHER_AUTH_TOKEN,
                    'Content-Type': 'application/json',
                },
            });

            if (!response.ok) {
                 // Nếu API lỗi, hiển thị lỗi rõ ràng
                const errorText = await response.text();
                throw new Error(`Lỗi API TikTok Shop: ${response.status} - ${errorText.substring(0, 100)}...`);
            }
            
            const data = await response.json();
            if (data && Array.isArray(data.data)) {
                setTiktokProducts(data.data);
            } else {
                 // Xử lý trường hợp API trả về thành công nhưng data rỗng
                setTiktokProducts([]);
            }

        } catch (error) {
            console.error("Lỗi fetch TikTok Products:", error);
            setMessage(`Lỗi tải sản phẩm: ${error.message}. Vui lòng thử từ khóa khác.`);
            setTiktokProducts([]);
        } finally {
            setIsSearching(false);
        }
    };

    const analyzeProductReviews = async (product) => {
        if (!product) return;
        setAiReviewAnalysis({ product, loading: true, result: null });

        const systemPrompt = `Bạn là một nhà phân tích đánh giá sản phẩm chuyên nghiệp. Dựa trên Tên và Mô tả sản phẩm sau, hãy **dự đoán** 3 điểm mạnh (Pros), 3 điểm yếu (Cons) tiềm năng mà người dùng thường phản hồi, và tóm tắt Tình cảm (Sentiment) tổng thể (Tích cực/Trung lập/Tiêu cực). Phản hồi phải là một đối tượng JSON hợp lệ theo schema yêu cầu.`;

        const userPrompt = `Phân tích sản phẩm:
        - Tên: ${product.title}
        - Mô tả: ${product.description ? product.description.substring(0, 500) : 'Không có mô tả chi tiết.'}
        - Giá: ${formatCurrency(product.price)}
        `;

        const result = await callGeminiApi(userPrompt, systemPrompt, false, true);

        if (result.error) {
            setAiReviewAnalysis({ product, loading: false, result: { error: result.error } });
        } else {
            setAiReviewAnalysis({ product, loading: false, result });
        }
    };
    
    const getAiTrendingSuggestion = async () => {
        setIsAiTrendingLoading(true);
        setAiTrendingProducts('Đang tìm kiếm các sản phẩm trending liên quan đến từ khóa...');
        
        const systemPrompt = `Bạn là một chuyên gia phân tích thị trường và xu hướng tiêu dùng tại Việt Nam. Nhiệm vụ của bạn là sử dụng Google Search để xác định các sản phẩm đang có xu hướng mua sắm hoặc được quan tâm nhiều nhất dựa trên từ khóa tìm kiếm gần đây. Hãy tạo ra một danh sách gồm 5 đến 7 sản phẩm/danh mục nhỏ đang "trending" hoặc "hot sale" trong lĩnh vực liên quan. Phản hồi phải là một danh sách gạch đầu dòng ngắn gọn bằng tiếng Việt, không quá 150 từ.`;
        
        const userPrompt = `Tìm các sản phẩm đang trending hoặc bán chạy liên quan đến từ khóa: ${searchKeywords}.`;

        const result = await callGeminiApi(userPrompt, systemPrompt, true, false);
        setAiTrendingProducts(typeof result === 'string' ? result : result.error || 'Lỗi tải gợi ý sản phẩm trending.');
        setIsAiTrendingLoading(false);
    };


    // --- Data CRUD Operations (MOCKING JSON/LOCAL STORAGE) ---

    const saveTransaction = (e) => {
        e.preventDefault();
        if (isAnonymous) return setMessage("Vui lòng đăng nhập để lưu dữ liệu cá nhân.");
        setLoading(true);

        const amount = Number(transactionForm.amount);
        if (isNaN(amount) || amount <= 0) {
            setMessage("Số tiền không hợp lệ.");
            setLoading(false);
            return;
        }

        // MOCK: Giả lập lưu vào JSON/Local Storage
        setTimeout(() => {
            const newTransaction = {
                id: crypto.randomUUID(), 
                type: transactionForm.type,
                category: transactionForm.category,
                amount: amount,
                description: transactionForm.description,
                date: new Date(transactionForm.date), // Store as Date object in state
            };

            setTransactions(prev => [newTransaction, ...prev]);
            setMessage(`${transactionForm.type === 'income' ? 'Thu nhập' : 'Chi tiêu'} đã được lưu thành công. (JSON Data Save)`);
            setTransactionForm({ type: 'expense', category: 'Ăn uống', amount: '', description: '', date: new Date().toISOString().substring(0, 10) });
            setLoading(false);
        }, 500);
    };
    
    const deleteTransaction = (id) => {
        if (isAnonymous) return setMessage("Vui lòng đăng nhập để chỉnh sửa dữ liệu cá nhân.");
        setModal({
            show: true,
            title: 'Xác nhận xóa giao dịch',
            body: 'Bạn có chắc chắn muốn xóa giao dịch này? Hành động này không thể hoàn tác.',
            onConfirm: () => {
                 // MOCK: Xóa khỏi state (tự động lưu vào JSON/Local Storage)
                setTransactions(prev => prev.filter(t => t.id !== id));
                setMessage('Giao dịch đã được xóa thành công. (JSON Data Delete)');
                setModal({ show: false, title: '', body: '', onConfirm: () => {} });
            }
        });
    };

    const saveInvestment = (e) => {
        e.preventDefault();
        if (isAnonymous) return setMessage("Vui lòng đăng nhập để lưu dữ liệu cá nhân.");
        setLoading(true);

        const shares = Number(investmentForm.shares);
        const purchasePrice = Number(investmentForm.purchasePrice);
        const currentPrice = Number(investmentForm.currentPrice);
        
        if (isNaN(shares) || isNaN(purchasePrice) || isNaN(currentPrice) || shares <= 0 || purchasePrice <= 0 || currentPrice <= 0) {
            setMessage("Thông tin cổ phần/giá không hợp lệ.");
            setLoading(false);
            return;
        }

        // MOCK: Giả lập lưu vào JSON/Local Storage
        setTimeout(() => {
            const newInvestment = {
                id: crypto.randomUUID(),
                ticker: investmentForm.ticker.toUpperCase(),
                type: investmentForm.type,
                shares: shares,
                purchasePrice: purchasePrice,
                currentPrice: currentPrice,
                dateAcquired: new Date(investmentForm.dateAcquired), // Store as Date object in state
            };

            setInvestments(prev => [newInvestment, ...prev]);
            setMessage(`Khoản đầu tư '${investmentForm.ticker}' đã được lưu thành công. (JSON Data Save)`);
            setInvestmentForm({ ticker: '', type: 'Cổ phiếu', purchasePrice: '', currentPrice: '', shares: '', dateAcquired: new Date().toISOString().substring(0, 10) });
            setLoading(false);
        }, 500);
    };
    
    const deleteInvestment = (id, ticker) => {
        if (isAnonymous) return setMessage("Vui lòng đăng nhập để chỉnh sửa dữ liệu cá nhân.");
         setModal({
            show: true,
            title: 'Xác nhận xóa khoản đầu tư',
            body: `Bạn có chắc chắn muốn xóa khoản đầu tư ${ticker}? Hành động này không thể hoàn tác.`,
            onConfirm: () => {
                 // MOCK: Xóa khỏi state (tự động lưu vào JSON/Local Storage)
                setInvestments(prev => prev.filter(i => i.id !== id));
                setMessage(`Khoản đầu tư ${ticker} đã được xóa thành công. (JSON Data Delete)`);
                setModal({ show: false, title: '', body: '', onConfirm: () => {} });
            }
        });
    };

    const updateInvestmentPrice = (id, newPrice) => {
        if (isAnonymous) return setMessage("Vui lòng đăng nhập để chỉnh sửa dữ liệu cá nhân.");
        
        const price = Number(newPrice);
        if (isNaN(price) || price <= 0) {
            setMessage("Giá cập nhật không hợp lệ.");
            return;
        }

        // MOCK: Cập nhật state (tự động lưu vào JSON/Local Storage)
        setInvestments(prev => prev.map(inv => inv.id === id ? { ...inv, currentPrice: price } : inv));
        setMessage("Cập nhật giá thành công. (JSON Data Update)");
    };

    // --- AI Suggestion Logic (Giữ nguyên) ---
    const getAiInvestmentSuggestion = async () => {
        if (isAnonymous) return setAiInvestmentSuggestion("Vui lòng đăng nhập để sử dụng tính năng AI phân tích danh mục cá nhân.");
        setAiInvestmentSuggestion('Đang phân tích tình hình vĩ mô và danh mục của bạn... (Sử dụng Google Search Grounding)');
        setAiLoading(true);
        
        const portfolioData = investments.map(inv => ({
            Mã_Ticker: inv.ticker, Loại: inv.type, Giá_mua: inv.purchasePrice,
            Giá_hiện_tại: inv.currentPrice, Số_lượng: inv.shares,
        }));

        const systemPrompt = `Bạn là một nhà phân tích tài chính toàn cầu. Nhiệm vụ của bạn là phân tích dữ liệu thị trường hiện tại và dữ liệu vĩ mô (vui lòng sử dụng Google Search) để đưa ra đề xuất đầu tư. Hãy dựa trên danh mục đầu tư hiện tại của người dùng (nếu có) để đưa ra 3 chủ đề đầu tư cấp cao (ví dụ: Công nghệ AI, Năng lượng tái tạo) và 2 hành động cụ thể cho danh mục của họ. Đảm bảo phản hồi bằng tiếng Việt và không quá 400 từ.`;
        
        const userPrompt = `Danh mục đầu tư hiện tại của tôi: ${JSON.stringify(portfolioData)}. Hãy phân tích tình hình vĩ mô và đưa ra các đề xuất đầu tư tốt hơn cho tôi.`;

        const result = await callGeminiApi(userPrompt, systemPrompt, true, false);
        setAiInvestmentSuggestion(typeof result === 'string' ? result : result.error || 'Lỗi tải đề xuất đầu tư.');
        setAiLoading(false);
    };
    
    const getAiSavingSuggestion = async () => {
        if (isAnonymous) return setAiSavingSuggestion("Vui lòng đăng nhập để sử dụng tính năng AI phân tích chi tiêu cá nhân.");
        setAiSavingSuggestion('Đang phân tích lịch sử chi tiêu của bạn và tìm kiếm cơ hội tiết kiệm...');
        setAiLoading(true);
        
        const expenseHistory = transactions
            .filter(t => t.type === 'expense')
            .sort((a, b) => b.date.getTime() - a.date.getTime()) 
            .slice(0, 30)
            .map(t => ({
                Ngày: t.date.toLocaleDateString('vi-VN'), Hạng_mục: t.category,
                Số_tiền: t.amount, Mô_tả: t.description,
            }));

        const systemPrompt = `Bạn là một chuyên gia tài chính cá nhân và săn sale. Nhiệm vụ của bạn là phân tích thói quen chi tiêu của người dùng và đưa ra các gợi ý tiết kiệm thực tế. 1. Phân tích lịch sử chi tiêu (JSON bên dưới) để xác định 3 hạng mục chi tiêu cao nhất hoặc thường xuyên nhất. 2. Đưa ra 2 mẹo tiết kiệm cụ thể và thực tế cho 3 hạng mục đó. 3. Gợi ý 1 cách để người dùng tận dụng các đợt giảm giá (sale) dựa trên các mặt hàng họ thường mua. Đảm bảo phản hồi bằng tiếng Việt và không quá 300 từ.`;
        
        const userPrompt = `Lịch sử chi tiêu gần đây của tôi: ${JSON.stringify(expenseHistory)}. Hãy gợi ý chi tiêu tiết kiệm hơn.`;

        const result = await callGeminiApi(userPrompt, systemPrompt, false, false);
        setAiSavingSuggestion(typeof result === 'string' ? result : result.error || 'Lỗi tải gợi ý tiết kiệm.');
        setAiLoading(false);
    };

    // --- CALCULATIONS (useMemo) ---
    
    const currentStats = useMemo(() => {
        if (isAnonymous) return { income: 0, expense: 0, net: 0, roi: 0 };
        const now = new Date();
        const startOfMonth = getStartOfMonth(now);
        const { totalIncome, totalExpense } = analyzeTransactions(transactions, startOfMonth, now);
        const roi = calculatePortfolioROI(investments);
        return { income: totalIncome, expense: totalExpense, net: totalIncome - totalExpense, roi: roi };
    }, [transactions, investments, isAnonymous]);
    
    const allReports = useMemo(() => {
        if (isAnonymous) return { finance: {}, roi: [] };
        const now = new Date();
        const reportData = {};
        const periods = [
            { id: 'weekly', name: 'Tuần này', start: getStartOfWeek(now), end: now },
            { id: 'monthly', name: 'Tháng này', start: getStartOfMonth(now), end: now },
            { id: 'quarterly', name: 'Quý này', start: getStartOfQuarter(now), end: now },
            { id: 'yearly', name: 'Năm nay', start: getStartOfYear(now), end: now },
        ];
        periods.forEach(p => {
            reportData[p.id] = {
                ...analyzeTransactions(transactions, p.start, p.end),
                name: p.name,
                net: analyzeTransactions(transactions, p.start, p.end).totalIncome - analyzeTransactions(transactions, p.start, p.end).totalExpense
            };
        });
        const roiReports = [];
        const calculateInvestmentValueChange = (startDate, endDate) => {
            const filteredInvestments = investments.filter(inv => inv.dateAcquired <= endDate);
            if (filteredInvestments.length === 0) return { initial: 0, current: 0, roi: 0 };
            let initialValue = 0; let finalValue = 0;
            filteredInvestments.forEach(inv => {
                const shares = inv.shares || 0;
                initialValue += shares * inv.purchasePrice; 
                finalValue += shares * inv.currentPrice; 
            });
            const roi = initialValue === 0 ? 0 : ((finalValue - initialValue) / initialValue) * 100;
            return { initial: initialValue, current: finalValue, roi };
        };
        periods.forEach(p => { roiReports.push({ name: p.name, ...calculateInvestmentValueChange(p.start, p.end) }); });
        return { finance: reportData, roi: roiReports };
    }, [transactions, investments, isAnonymous]);

    const filteredVouchers = useMemo(() => {
        return vouchers.filter(v => {
            const domainMatch = voucherFilters.domain === 'all' || v.domain === voucherFilters.domain;
            const categoryMatch = voucherFilters.category === 'all' || (v.categories && v.categories.some(c => (c.category_name_show || c.category_name) === voucherFilters.category));
            const isHotDeal = v.coupons?.[0]?.coupon_code || v.content.includes('%');
            const hotDealMatch = !voucherFilters.hotDeal || (voucherFilters.hotDeal && isHotDeal);
            const freeShippingMatch = !voucherFilters.freeShipping || (v.content.toLowerCase().includes('miễn phí vận chuyển') || v.name.toLowerCase().includes('miễn phí vận chuyển'));
            return domainMatch && categoryMatch && hotDealMatch && freeShippingMatch;
        });
    }, [vouchers, voucherFilters]);
    
    const sortedProducts = useMemo(() => {
        return [...tiktokProducts].sort((a, b) => {
            const priceA = a.price || 0;
            const priceB = b.price || 0;
            const commissionA = a.commission_rate || 0;
            const commissionB = b.commission_rate || 0;

            if (productSort === 'price_asc') {
                return priceA - priceB;
            } else if (productSort === 'price_desc') {
                return priceB - priceA;
            } else if (productSort === 'commission_desc') {
                 return commissionB - commissionA;
            }
            return 0;
        });
    }, [tiktokProducts, productSort]);

    // --- UI Components (Giữ nguyên) ---
    
    const CustomModal = ({ show, title, body, onConfirm, onClose }) => {
        if (!show) return null;
        return (
            <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full">
                    <div className="p-6">
                        <h3 className="text-xl font-bold text-gray-900 mb-2">{title}</h3>
                        <p className="text-sm text-gray-600 mb-6">{body}</p>
                        <div className="flex justify-end space-x-3">
                            <button onClick={onClose} className="px-4 py-2 bg-gray-200 text-gray-700 font-semibold rounded-lg hover:bg-gray-300 transition">Hủy</button>
                            <button onClick={onConfirm} className="px-4 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition">Xác Nhận Xóa</button>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const ReviewModal = ({ analysis, onClose }) => {
        if (!analysis || !analysis.product) return null;

        const { product, loading, result } = analysis;
        const sentimentColor = result?.sentiment === 'Tích cực' ? 'text-green-600' : 
                               result?.sentiment === 'Tiêu cực' ? 'text-red-600' : 'text-yellow-600';

        return (
            <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full">
                    <div className="p-6">
                        <h3 className="text-2xl font-bold text-indigo-600 mb-4 border-b pb-2">Phân Tích Đánh Giá AI (Dự Đoán)</h3>
                        <div className="mb-4">
                            <p className="text-base font-semibold text-gray-800 line-clamp-2">Sản phẩm: {product.title}</p>
                            <p className="text-sm text-gray-500">Giá: {formatCurrency(product.price)} | Hoa hồng: {(product.commission_rate * 100).toFixed(2)}%</p>
                        </div>

                        {loading ? (
                            <div className="flex items-center justify-center py-10 text-indigo-500">
                                <Loader className="w-6 h-6 animate-spin mr-2" /> Đang phân tích Gemini AI...
                            </div>
                        ) : result.error ? (
                             <div className="p-4 bg-red-100 text-red-700 rounded-lg text-sm">Lỗi phân tích: {result.error}</div>
                        ) : (
                            <div className="space-y-4">
                                <div className="p-3 rounded-lg border">
                                    <p className="font-bold text-sm text-gray-700">Tình cảm tổng thể:</p>
                                    <span className={`text-xl font-extrabold ${sentimentColor}`}>{result.sentiment || 'Không rõ'}</span>
                                </div>
                                
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-green-50 p-3 rounded-lg border border-green-300">
                                        <h4 className="font-bold text-green-700 flex items-center mb-2"><PlusCircle className="w-4 h-4 mr-1"/> Điểm Mạnh Tiềm Năng (Pros)</h4>
                                        <ul className="list-disc list-inside text-sm text-gray-700 space-y-1">
                                            {result.pros?.map((p, i) => <li key={i}>{p}</li>)}
                                        </ul>
                                    </div>
                                    <div className="bg-red-50 p-3 rounded-lg border border-red-300">
                                        <h4 className="font-bold text-red-700 flex items-center mb-2"><MinusCircle className="w-4 h-4 mr-1"/> Điểm Yếu Tiềm Năng (Cons)</h4>
                                        <ul className="list-disc list-inside text-sm text-gray-700 space-y-1">
                                            {result.cons?.map((c, i) => <li key={i}>{c}</li>)}
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        )}
                        
                        <button onClick={onClose} className="mt-6 w-full py-2 px-4 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 transition">Đóng</button>
                    </div>
                </div>
            </div>
        );
    };

    const AuthModal = ({ show, onClose, onAction, loading, error, setMessage }) => {
        const [email, setEmail] = useState('');
        const [password, setPassword] = useState('');
        const [isRegistering, setIsRegistering] = useState(false);

        if (!show) return null;

        const handleSubmit = (e) => {
            e.preventDefault();
            setMessage(''); 
            onAction(email, password, isRegistering);
        };

        return (
            <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-8">
                    <h3 className="text-2xl font-bold text-indigo-600 mb-4">
                        {isRegistering ? 'Đăng Ký Tài Khoản' : 'Đăng Nhập'} (Mock)
                    </h3>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 flex items-center mb-1"><Mail className="w-4 h-4 mr-2" /> Email</label>
                            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="w-full p-2 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500"/>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 flex items-center mb-1"><Lock className="w-4 h-4 mr-2" /> Mật khẩu (ít nhất 6 ký tự)</label>
                            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength="6" className="w-full p-2 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500"/>
                        </div>
                        <button type="submit" disabled={loading} className={`w-full py-2 px-4 rounded-lg text-white font-semibold transition ${loading ? 'bg-gray-400' : 'bg-indigo-600 hover:bg-indigo-700'}`}>
                            {loading ? 'Đang xử lý...' : isRegistering ? 'Đăng Ký' : 'Đăng Nhập'}
                        </button>
                    </form>
                    {error && <p className="mt-3 text-sm text-center text-red-500">{error}</p>}
                    <div className="mt-4 text-center">
                        <button type="button" onClick={() => setIsRegistering(!isRegistering)} className="text-sm text-indigo-500 hover:text-indigo-700 transition">
                            {isRegistering ? 'Đã có tài khoản? Đăng nhập ngay.' : 'Chưa có tài khoản? Đăng ký ngay.'}
                        </button>
                    </div>
                    <button onClick={onClose} className="mt-6 w-full py-2 px-4 bg-gray-100 text-gray-700 font-semibold rounded-lg hover:bg-gray-200 transition">Hủy</button>
                </div>
            </div>
        );
    };

    const TabButton = ({ id, label, Icon }) => (
        <button
            onClick={() => setActiveTab(id)}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-all ${
                activeTab === id
                    ? 'bg-indigo-600 text-white shadow-lg'
                    : 'text-gray-600 hover:bg-gray-100'
            }`}
        >
            <Icon className="w-5 h-5" />
            <span className="hidden md:inline">{label}</span>
        </button>
    );
    
    const Card = ({ title, value, icon, color, footer }) => (
        <div className={`p-5 rounded-xl shadow-xl border-t-4 ${color} bg-white transition duration-300 hover:shadow-2xl`}>
            <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-500 uppercase">{title}</p>
                {icon}
            </div>
            <p className="text-3xl font-bold mt-2 text-gray-800">{value}</p>
            {footer && <p className="text-xs text-gray-400 mt-3">{footer}</p>}
        </div>
    );
    
    const MarketNewsCard = ({ news }) => {
        const lines = news.split('\n').filter(line => line.trim().length > 0);
        return (
            <div className="bg-white p-6 rounded-xl shadow-lg border-l-4 border-teal-500">
                <h3 className="text-2xl font-bold text-teal-700 mb-4 flex items-center">
                    <TrendingUp className="w-6 h-6 mr-2" /> Tin Tức Thị Trường Tài Chính (Gemini AI)
                </h3>
                <ul className="space-y-3 text-sm text-gray-800 list-none p-0">
                    {lines.map((line, index) => {
                        const content = line.replace(/^- /, '').trim();
                        return (
                            <li key={index} className="flex items-start">
                                <span className="text-teal-500 mr-2 mt-1">
                                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 8 8"><circle cx="4" cy="4" r="3" /></svg>
                                </span>
                                <p className="leading-relaxed">{content}</p>
                            </li>
                        );
                    })}
                </ul>
                <p className="mt-4 text-xs text-gray-400 italic">
                    Nguồn tin được tổng hợp từ Google Search để đảm bảo tính thời sự.
                </p>
            </div>
        );
    };

    const VoucherSection = ({ filteredVouchers, voucherFilters, setVoucherFilters, availableDomains, availableCategories, homeLoading }) => (
        <div className="bg-white p-6 rounded-xl shadow-lg border-l-4 border-pink-500">
            <h3 className="text-2xl font-bold text-pink-700 mb-6 flex items-center">
                <PiggyBank className="w-6 h-6 mr-2" /> Mã Giảm Giá & Ưu Đãi Tiết Kiệm
            </h3>
            <div className="flex flex-wrap gap-4 mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
                <Filter className="w-5 h-5 text-gray-500" />
                <div className="flex flex-col text-sm w-full sm:w-auto">
                    <label className="text-gray-700 font-medium mb-1">Sàn TMĐT</label>
                    <select value={voucherFilters.domain} onChange={(e) => setVoucherFilters({...voucherFilters, domain: e.target.value})} className="p-2 border border-gray-300 rounded-md bg-white">
                        <option value="all">Tất cả</option>
                        {availableDomains.map(d => (<option key={d} value={d}>{d.toUpperCase()}</option>))}
                    </select>
                </div>
                <div className="flex flex-col text-sm w-full sm:w-auto">
                    <label className="text-gray-700 font-medium mb-1">Danh mục</label>
                    <select value={voucherFilters.category} onChange={(e) => setVoucherFilters({...voucherFilters, category: e.target.value})} className="p-2 border border-gray-300 rounded-md bg-white">
                        <option value="all">Tất cả</option>
                        {availableCategories.map(c => (<option key={c} value={c}>{c}</option>))}
                    </select>
                </div>
                <div className="flex items-end space-x-4 ml-auto">
                    <div className="flex items-center">
                        <input type="checkbox" id="hotDeal" checked={voucherFilters.hotDeal} onChange={(e) => setVoucherFilters({...voucherFilters, hotDeal: e.target.checked})} className="h-4 w-4 text-pink-600 border-gray-300 rounded"/>
                        <label htmlFor="hotDeal" className="ml-2 text-sm text-gray-700 font-medium">Hot Deal</label>
                    </div>
                    <div className="flex items-center">
                        <input type="checkbox" id="freeShipping" checked={voucherFilters.freeShipping} onChange={(e) => setVoucherFilters({...voucherFilters, freeShipping: e.target.checked})} className="h-4 w-4 text-pink-600 border-gray-300 rounded"/>
                        <label htmlFor="freeShipping" className="ml-2 text-sm text-gray-700 font-medium">Miễn Phí VC</label>
                    </div>
                </div>
            </div>

            {filteredVouchers.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredVouchers.slice(0, 12).map((voucher, index) => (
                        <div key={index} className="border border-gray-200 rounded-xl overflow-hidden shadow-md hover:shadow-lg transition duration-300 transform hover:-translate-y-0.5">
                            <div className="p-4">
                                <img 
                                    src={voucher.image || `https://placehold.co/100x50/f43f5e/ffffff?text=${voucher.merchant}`} 
                                    alt={voucher.merchant} 
                                    className="w-16 h-12 object-contain mb-3 rounded"
                                    onError={(e) => e.target.src = `https://placehold.co/100x50/f43f5e/ffffff?text=${voucher.merchant}`}
                                />
                                <p className="text-sm font-semibold text-gray-800 line-clamp-2 min-h-[40px]">{voucher.name}</p>
                                <p className="text-xs text-pink-600 mt-1 font-bold flex items-center">
                                    Mã: <span className="text-indigo-600 ml-1 bg-indigo-100 px-2 py-0.5 rounded-md text-sm cursor-copy" title="Click để copy">
                                        {voucher.coupons?.[0]?.coupon_code || 'Không mã'}
                                    </span>
                                </p>
                                <p className="text-xs text-gray-500 mt-1 line-clamp-1">HSD: {new Date(voucher.end_time).toLocaleDateString('vi-VN')}</p>
                            </div>
                            <a href={voucher.aff_link} target="_blank" rel="noopener noreferrer" className="block w-full text-center py-2 bg-pink-500 text-white font-medium hover:bg-pink-600 transition">Lấy Mã & Mua Ngay</a>
                        </div>
                    ))}
                </div>
            ) : (
                <p className="text-center text-gray-500 py-6">{homeLoading ? 'Đang tải...' : 'Không tìm thấy ưu đãi nào phù hợp với bộ lọc.'}</p>
            )}
        </div>
    );
    
    // --- Render Sections ---

    const renderHomePage = () => (
        <div className="space-y-10">
            <header className="text-center p-12 bg-indigo-50 rounded-xl shadow-inner border border-indigo-200">
                <h2 className="text-4xl font-extrabold text-indigo-800 mb-4">Chào mừng đến với Trợ lý Tài chính Gia đình!</h2>
                <p className="text-lg text-gray-600 mb-6 max-w-2xl mx-auto">Đây là ứng dụng **quản lý thu chi**, **đầu tư** và **mua sắm thông minh** toàn diện. Đăng ký ngay để theo dõi Thu Chi, Đầu tư cá nhân, nhận các Báo cáo chuyên sâu và Gợi ý tiết kiệm/đầu tư thông minh từ AI Gemini.</p>
                <button onClick={() => setShowAuthForm(true)} className="inline-flex items-center px-6 py-3 bg-indigo-600 text-white text-lg font-bold rounded-full shadow-lg hover:bg-indigo-700 transition duration-300 transform hover:scale-105">
                    <Mail className="w-5 h-5 mr-2" /> Bắt đầu ngay (Đăng ký / Đăng nhập)
                </button>
            </header>
            <MarketNewsCard news={marketNews} />
            <VoucherSection filteredVouchers={filteredVouchers} voucherFilters={voucherFilters} setVoucherFilters={setVoucherFilters} availableDomains={availableDomains} availableCategories={availableCategories} homeLoading={homeLoading}/>
        </div>
    );

    const renderDashboard = () => (
        <div className="space-y-8">
            <h2 className="text-3xl font-extrabold text-gray-900 border-b pb-2">Bảng Điều Khiển Tổng Quan</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <Card title="Tổng Thu (T. này)" value={formatCurrency(currentStats.income)} icon={<ArrowUpRight className="w-6 h-6 text-green-500" />} color="border-green-500"/>
                <Card title="Tổng Chi (T. này)" value={formatCurrency(currentStats.expense)} icon={<ArrowDownRight className="w-6 h-6 text-red-500" />} color="border-red-500"/>
                <Card title="Tiết Kiệm Ròng (T. này)" value={formatCurrency(currentStats.net)} icon={<PiggyBank className="w-6 h-6 text-indigo-500" />} color="border-indigo-500" footer={currentStats.net >= 0 ? 'Tình hình tài chính tích cực' : 'Cần xem xét chi tiêu'}/>
                <Card title="Tỷ Suất Sinh Lời (ROI)" value={`${currentStats.roi.toFixed(2)} %`} icon={<TrendingUp className={`w-6 h-6 ${currentStats.roi >= 0 ? 'text-teal-500' : 'text-orange-500'}`} />} color={`border-${currentStats.roi >= 0 ? 'teal-500' : 'orange-500'}`}/>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg">
                <h3 className="text-xl font-semibold mb-4 text-gray-700">Phân tích Thu Chi Theo Danh Mục (Tháng này)</h3>
                <div className="space-y-3">
                    {(() => {
                        const categories = transactions
                            .filter(t => t.date >= getStartOfMonth(new Date()))
                            .reduce((acc, t) => {
                                const key = `${t.type} - ${t.category}`;
                                acc[key] = (acc[key] || 0) + t.amount;
                                return acc;
                            }, {});
                            
                        return Object.entries(categories).sort(([, a], [, b]) => b - a).map(([key, amount]) => {
                                const [type, category] = key.split(' - ');
                                const total = type === 'income' ? currentStats.income : currentStats.expense;
                                const percentage = total === 0 ? 0 : (amount / total) * 100;
                                return (
                                    <div key={key} className="flex flex-col">
                                        <div className="flex justify-between text-sm">
                                            <span className={`font-medium ${type === 'income' ? 'text-green-600' : 'text-red-600'}`}>{category} ({type === 'income' ? 'Thu' : 'Chi'})</span>
                                            <span className="font-bold">{formatCurrency(amount)}</span>
                                        </div>
                                        <div className="w-full bg-gray-200 rounded-full h-2.5 mt-1">
                                            <div className={`h-2.5 rounded-full ${type === 'income' ? 'bg-green-400' : 'bg-red-400'}`} style={{ width: `${Math.min(100, percentage.toFixed(0))}%` }}></div>
                                        </div>
                                    </div>
                                );
                            });
                    })()}
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 p-6 rounded-xl shadow-lg border border-indigo-200">
                    <div className="flex items-center space-x-2 text-indigo-700 mb-3"><Zap className="w-5 h-5" /><h3 className="text-lg font-bold">Gợi Ý Tiết Kiệm Nhanh</h3></div>
                    <p className="text-sm text-gray-600">{typeof aiSavingSuggestion === 'string' ? aiSavingSuggestion.substring(0, 150) + '...' : 'Nhấn "Yêu Cầu Gợi Ý" trong tab AI để nhận đề xuất dựa trên lịch sử chi tiêu của bạn.'}</p>
                    <button onClick={() => { setActiveTab('ai'); getAiSavingSuggestion(); }} className="mt-3 text-indigo-600 hover:text-indigo-800 text-sm font-semibold transition">Xem chi tiết &gt;</button>
                </div>
                <div className="bg-gradient-to-br from-teal-50 to-teal-100 p-6 rounded-xl shadow-lg border border-teal-200">
                    <div className="flex items-center space-x-2 text-teal-700 mb-3"><TrendingUp className="w-5 h-5" /><h3 className="text-lg font-bold">Đề Xuất Đầu Tư Nhanh</h3></div>
                    <p className="text-sm text-gray-600">{typeof aiInvestmentSuggestion === 'string' ? aiInvestmentSuggestion.substring(0, 150) + '...' : 'Nhấn "Yêu Cầu Đề Xuất" trong tab AI để nhận phân tích vĩ mô và đề xuất đầu tư.'}</p>
                    <button onClick={() => { setActiveTab('ai'); getAiInvestmentSuggestion(); }} className="mt-3 text-teal-600 hover:text-teal-800 text-sm font-semibold transition">Xem chi tiết &gt;</button>
                </div>
            </div>
            <MarketNewsCard news={marketNews} />
            <VoucherSection filteredVouchers={filteredVouchers} voucherFilters={voucherFilters} setVoucherFilters={setVoucherFilters} availableDomains={availableDomains} availableCategories={availableCategories} homeLoading={homeLoading}/>
        </div>
    );
    
    // ... Render Transactions, Investments, Reports, AiFeatures sections (Logic kept) ...

    const renderTransactions = () => (
        <div className="space-y-6">
            <h2 className="text-3xl font-extrabold text-gray-900 border-b pb-2">Quản Lý Thu Chi</h2>
            <div className="bg-white p-6 rounded-xl shadow-lg">
                <h3 className="text-xl font-semibold mb-4 text-gray-700">Thêm Giao Dịch Mới</h3>
                <form onSubmit={saveTransaction} className="grid grid-cols-2 gap-4 md:grid-cols-6 items-end">
                    <div className="col-span-2 md:col-span-1"><label className="block text-sm font-medium text-gray-700">Loại</label><select name="type" value={transactionForm.type} onChange={(e) => setTransactionForm(prev => ({ ...prev, type: e.target.value, category: e.target.value === 'expense' ? 'Ăn uống' : 'Lương' }))} className="mt-1 block w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"><option value="expense">Chi Tiêu</option><option value="income">Thu Nhập</option></select></div>
                    <div className="col-span-2 md:col-span-1"><label className="block text-sm font-medium text-gray-700">Hạng Mục</label><select name="category" value={transactionForm.category} onChange={(e) => setTransactionForm(prev => ({ ...prev, category: e.target.value }))} className="mt-1 block w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500">{(transactionForm.type === 'expense' ? expenseCategories : incomeCategories).map(cat => (<option key={cat} value={cat}>{cat}</option>))}</select></div>
                    <div className="col-span-2 md:col-span-1"><label className="block text-sm font-medium text-gray-700">Số Tiền (VND)</label><input type="number" name="amount" value={transactionForm.amount} onChange={(e) => setTransactionForm(prev => ({ ...prev, amount: e.target.value }))} required min="1000" placeholder="50,000" className="mt-1 block w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"/></div>
                    <div className="col-span-2 md:col-span-1"><label className="block text-sm font-medium text-gray-700">Ngày</label><input type="date" name="date" value={transactionForm.date} onChange={(e) => setTransactionForm(prev => ({ ...prev, date: e.target.value }))} required className="mt-1 block w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"/></div>
                    <div className="col-span-2 md:col-span-1"><label className="block text-sm font-medium text-gray-700">Mô Tả (Tùy chọn)</label><input type="text" name="description" value={transactionForm.description} onChange={(e) => setTransactionForm(prev => ({ ...prev, description: e.target.value }))} placeholder="Mua cà phê, Tiền lương tháng 10" className="mt-1 block w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"/></div>
                    <button type="submit" disabled={loading} className={`col-span-2 md:col-span-1 py-2 px-4 rounded-md text-white font-semibold transition ${loading ? 'bg-gray-400' : 'bg-indigo-600 hover:bg-indigo-700'}`}>{loading ? 'Đang lưu...' : 'Lưu Giao Dịch'}</button>
                </form>
                {message && <p className="mt-3 text-sm text-center text-gray-500">{message}</p>}
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg overflow-x-auto">
                <h3 className="text-xl font-semibold mb-4 text-gray-700">Lịch Sử Giao Dịch Gần Đây</h3>
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50"><tr><th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Ngày</th><th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Loại</th><th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Hạng Mục</th><th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Số Tiền</th><th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Mô Tả</th><th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Xóa</th></tr></thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {transactions.sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 10).map(t => (
                            <tr key={t.id}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{t.date.toLocaleDateString('vi-VN')}</td>
                                <td className={`px-6 py-4 whitespace-nowrap text-sm font-medium ${t.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>{t.type === 'income' ? 'Thu' : 'Chi'}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{t.category}</td>
                                <td className={`px-6 py-4 whitespace-nowrap text-sm font-bold text-right ${t.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>{formatCurrency(t.amount)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{t.description}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-center">
                                     <button onClick={() => deleteTransaction(t.id)} className="text-red-500 hover:text-red-700 p-1 rounded-full hover:bg-red-50 transition" title="Xóa giao dịch"><Trash2 className="w-5 h-5" /></button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {transactions.length === 0 && <p className="text-center py-4 text-gray-500">Chưa có giao dịch nào được ghi lại.</p>}
            </div>
        </div>
    );

    const renderInvestments = () => (
        <div className="space-y-6">
            <h2 className="text-3xl font-extrabold text-gray-900 border-b pb-2">Quản Lý Danh Mục Đầu Tư</h2>
            <div className="bg-white p-6 rounded-xl shadow-lg">
                <h3 className="text-xl font-semibold mb-4 text-gray-700">Thêm Khoản Đầu Tư Mới</h3>
                <form onSubmit={saveInvestment} className="grid grid-cols-2 gap-4 md:grid-cols-6 items-end">
                    <div className="col-span-2 md:col-span-1"><label className="block text-sm font-medium text-gray-700">Mã Cổ Phiếu/Ticker</label><input type="text" name="ticker" value={investmentForm.ticker} onChange={(e) => setInvestmentForm(prev => ({ ...prev, ticker: e.target.value }))} required placeholder="VNM, FPT, Vàng SJC,..." className="mt-1 block w-full p-2 border border-gray-300 rounded-md focus:ring-teal-500 focus:border-teal-500"/></div>
                    <div className="col-span-2 md:col-span-1"><label className="block text-sm font-medium text-gray-700">Loại</label><select name="type" value={investmentForm.type} onChange={(e) => setInvestmentForm(prev => ({ ...prev, type: e.target.value }))} className="mt-1 block w-full p-2 border border-gray-300 rounded-md focus:ring-teal-500 focus:border-teal-500">{investmentTypes.map(type => (<option key={type} value={type}>{type}</option>))}</select></div>
                    <div className="col-span-2 md:col-span-1"><label className="block text-sm font-medium text-gray-700">Giá Mua</label><input type="number" name="purchasePrice" value={investmentForm.purchasePrice} onChange={(e) => setInvestmentForm(prev => ({ ...prev, purchasePrice: e.target.value }))} required min="0.01" placeholder="120,000" className="mt-1 block w-full p-2 border border-gray-300 rounded-md focus:ring-teal-500 focus:border-teal-500"/></div>
                    <div className="col-span-2 md:col-span-1"><label className="block text-sm font-medium text-gray-700">Số Lượng</label><input type="number" name="shares" value={investmentForm.shares} onChange={(e) => setInvestmentForm(prev => ({ ...prev, shares: e.target.value }))} required min="1" placeholder="100" className="mt-1 block w-full p-2 border border-gray-300 rounded-md focus:ring-teal-500 focus:border-teal-500"/></div>
                    <div className="col-span-2 md:col-span-1"><label className="block text-sm font-medium text-gray-700">Giá Hiện Tại (Giả định)</label><input type="number" name="currentPrice" value={investmentForm.currentPrice} onChange={(e) => setInvestmentForm(prev => ({ ...prev, currentPrice: e.target.value }))} required min="0.01" placeholder="130,000" className="mt-1 block w-full p-2 border border-gray-300 rounded-md focus:ring-teal-500 focus:border-teal-500"/></div>
                    <button type="submit" disabled={loading} className={`col-span-2 md:col-span-1 py-2 px-4 rounded-md text-white font-semibold transition ${loading ? 'bg-gray-400' : 'bg-teal-600 hover:bg-teal-700'}`}>{loading ? 'Đang lưu...' : 'Lưu Đầu Tư'}</button>
                </form>
                {message && <p className="mt-3 text-sm text-center text-gray-500">{message}</p>}
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg overflow-x-auto">
                <h3 className="text-xl font-semibold mb-4 text-gray-700">Danh Mục Hiện Tại</h3>
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50"><tr><th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Mã/Tên</th><th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Số Lượng</th><th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Giá Mua</th><th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Giá Hiện Tại</th><th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Tổng Giá Trị</th><th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Lãi/Lỗ (%)</th><th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Cập nhật/Xóa</th></tr></thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {investments.map(inv => {
                            const totalCost = inv.shares * inv.purchasePrice; const currentValue = inv.shares * inv.currentPrice; const profitLoss = currentValue - totalCost; const roi = totalCost === 0 ? 0 : (profitLoss / totalCost) * 100; const isPositive = profitLoss >= 0;
                            return (
                                <tr key={inv.id}>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{inv.ticker} ({inv.type})</td><td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-right">{inv.shares}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-right">{formatCurrency(inv.purchasePrice)}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-bold text-right">{formatCurrency(inv.currentPrice)}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-right text-teal-600">{formatCurrency(currentValue)}</td>
                                    <td className={`px-6 py-4 whitespace-nowrap text-sm font-bold text-right ${isPositive ? 'text-green-600' : 'text-red-600'}`}>{formatCurrency(profitLoss)} ({roi.toFixed(2)}%)</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-center flex items-center justify-center space-x-2">
                                        <input type="number" placeholder="Giá mới" min="0.01" onKeyDown={(e) => { if (e.key === 'Enter') { updateInvestmentPrice(inv.id, e.target.value); e.target.value = ''; }}} className="w-20 p-1 text-sm border border-gray-300 rounded-md"/>
                                        <button onClick={() => deleteInvestment(inv.id, inv.ticker)} className="text-red-500 hover:text-red-700 p-1 rounded-full hover:bg-red-50 transition" title="Xóa khoản đầu tư"><Trash2 className="w-5 h-5" /></button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                {investments.length === 0 && <p className="text-center py-4 text-gray-500">Chưa có khoản đầu tư nào được ghi lại.</p>}
            </div>
        </div>
    );
    
    const renderReports = () => (
        <div className="space-y-8">
            <h2 className="text-3xl font-extrabold text-gray-900 border-b pb-2">Báo Cáo Thống Kê</h2>
            <div className="bg-white p-6 rounded-xl shadow-lg">
                <h3 className="text-2xl font-bold mb-4 text-indigo-700 flex items-center"><BarChart2 className="w-6 h-6 mr-2" /> Thống Kê Thu Chi</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-center border-b pb-3 mb-3"><div className="font-bold text-gray-600">Thời gian</div><div className="font-bold text-green-600">Tổng Thu</div><div className="font-bold text-red-600">Tổng Chi</div><div className="font-bold text-indigo-600">Tiết Kiệm Ròng</div></div>
                {Object.values(allReports.finance).map(r => (<div key={r.id} className="grid grid-cols-1 md:grid-cols-4 gap-4 py-2 hover:bg-gray-50 rounded-md"><div className="text-base font-semibold text-gray-800">{r.name}</div><div className="text-sm text-green-600 font-medium">{formatCurrency(r.totalIncome)}</div><div className="text-sm text-red-600 font-medium">{formatCurrency(r.totalExpense)}</div><div className={`text-sm font-bold ${r.net >= 0 ? 'text-indigo-600' : 'text-orange-600'}`}>{formatCurrency(r.net)}</div></div>))}
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg">
                <h3 className="text-2xl font-bold mb-4 text-teal-700 flex items-center"><TrendingUp className="w-6 h-6 mr-2" /> Tỷ Suất Sinh Lời Danh Mục (ROI)</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-center border-b pb-3 mb-3"><div className="font-bold text-gray-600">Thời gian</div><div className="font-bold text-gray-600">Giá Trị Khởi Điểm</div><div className="font-bold text-gray-600">Giá Trị Hiện Tại</div><div className="font-bold text-teal-600">ROI (%)</div></div>
                {allReports.roi.map((r, index) => (<div key={index} className="grid grid-cols-1 md:grid-cols-4 gap-4 py-2 hover:bg-gray-50 rounded-md"><div className="text-base font-semibold text-gray-800">{r.name}</div><div className="text-sm text-gray-500 font-medium">{formatCurrency(r.initial)}</div><div className="text-sm text-teal-600 font-medium">{formatCurrency(r.current)}</div><div className={`text-sm font-bold ${r.roi >= 0 ? 'text-green-600' : 'text-red-600'}`}>{r.roi.toFixed(2)} %</div></div>))}
                {investments.length === 0 && <p className="text-center py-4 text-gray-500">Chưa có dữ liệu đầu tư để tính ROI.</p>}
            </div>
        </div>
    );
    
    const renderAiFeatures = () => (
        <div className="space-y-8">
            <h2 className="text-3xl font-extrabold text-gray-900 border-b pb-2 flex items-center"><Zap className="w-7 h-7 mr-2 text-indigo-600" /> Trợ Lý Tài Chính AI Gemini</h2>
            <div className="bg-white p-6 rounded-xl shadow-lg border-2 border-teal-200">
                <h3 className="text-2xl font-bold mb-4 text-teal-700">Đề Xuất Đầu Tư & Phân Tích Vĩ Mô</h3>
                <p className="text-sm text-gray-600 mb-4">AI sẽ phân tích danh mục hiện tại của bạn và sử dụng Google Search để tìm kiếm các xu hướng kinh tế vĩ mô mới nhất, từ đó đưa ra đề xuất tối ưu hóa danh mục đầu tư.</p>
                <button onClick={getAiInvestmentSuggestion} disabled={aiLoading} className={`py-2 px-4 rounded-lg text-white font-semibold transition ${aiLoading ? 'bg-gray-400' : 'bg-teal-600 hover:bg-teal-700'}`}>{aiLoading ? 'Đang Phân Tích...' : 'Yêu Cầu Đề Xuất Đầu Tư'}</button>
                <div className="mt-4 p-4 bg-teal-50 rounded-lg whitespace-pre-wrap text-sm text-gray-800 border border-teal-300"><strong className="text-teal-800">Phản hồi của AI:</strong><hr className="my-2 border-teal-300" />{aiInvestmentSuggestion || "Chưa có đề xuất. Nhấn nút để bắt đầu phân tích."}</div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg border-2 border-indigo-200">
                <h3 className="text-2xl font-bold mb-4 text-indigo-700">Gợi Ý Chi Tiêu & Tiết Kiệm Thông Minh</h3>
                <p className="text-sm text-gray-600 mb-4">AI sẽ phân tích lịch sử chi tiêu của bạn (30 giao dịch gần nhất) để tìm ra các hạng mục chi tiêu cao và đề xuất các mẹo tiết kiệm cụ thể, bao gồm cả gợi ý săn giảm giá.</p>
                <button onClick={getAiSavingSuggestion} disabled={aiLoading} className={`py-2 px-4 rounded-lg text-white font-semibold transition ${aiLoading ? 'bg-gray-400' : 'bg-indigo-600 hover:bg-indigo-700'}`}>{aiLoading ? 'Đang Phân Tích...' : 'Yêu Cầu Gợi Ý Tiết Kiệm'}</button>
                <div className="mt-4 p-4 bg-indigo-50 rounded-lg whitespace-pre-wrap text-sm text-gray-800 border border-indigo-300"><strong className="text-indigo-800">Phản hồi của AI:</strong><hr className="my-2 border-indigo-300" />{aiSavingSuggestion || "Chưa có gợi ý. Nhấn nút để bắt đầu phân tích."}</div>
            </div>
        </div>
    );
    
    const renderSmartShopping = () => (
        <div className="space-y-6">
            <h2 className="text-3xl font-extrabold text-gray-900 border-b pb-2 flex items-center"><ShoppingCart className="w-7 h-7 mr-2 text-pink-600" /> Mua Sắm Thông Minh (TikTok Shop)</h2>

            {/* Search and Filter */}
            <div className="bg-white p-6 rounded-xl shadow-lg flex flex-col md:flex-row gap-4 items-center">
                <form onSubmit={(e) => { e.preventDefault(); setSearchKeywords(searchQuery); setMessage(`Đang tìm kiếm sản phẩm: "${searchQuery}"...`); }} className="flex w-full md:w-1/2 space-x-3">
                    <input type="text" placeholder="Nhập từ khóa sản phẩm (ví dụ: dép, áo thun, son môi)" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} required className="w-full p-2 border border-gray-300 rounded-md focus:ring-pink-500 focus:border-pink-500"/>
                    <button type="submit" disabled={isSearching} className={`px-4 py-2 rounded-md text-white font-semibold transition ${isSearching ? 'bg-gray-400' : 'bg-pink-600 hover:bg-pink-700'}`}><Search className="w-5 h-5" /></button>
                </form>
                
                <div className="w-full md:w-auto flex items-center space-x-3 text-sm ml-auto">
                    <label className="text-gray-700 font-medium">Sắp xếp:</label>
                    <select value={productSort} onChange={(e) => setProductSort(e.target.value)} className="p-2 border border-gray-300 rounded-md bg-white">
                        <option value="price_asc">Giá (Tăng dần)</option>
                        <option value="price_desc">Giá (Giảm dần)</option>
                        <option value="commission_desc">Hoa hồng (Giảm dần)</option>
                    </select>
                </div>
            </div>
            
            {/* AI Trending Products Suggestion */}
            <div className="bg-white p-5 rounded-xl shadow-lg border-l-4 border-indigo-500">
                <h3 className="text-xl font-bold text-indigo-700 mb-3 flex items-center">
                    <Zap className="w-5 h-5 mr-2" /> Sản phẩm Trending (Gợi ý từ AI)
                </h3>
                <div className="text-sm text-gray-700 space-y-2">
                    {isAiTrendingLoading ? (
                        <div className="flex items-center text-indigo-500">
                            <Loader className="w-4 h-4 animate-spin mr-2" /> Đang phân tích xu hướng thị trường...
                        </div>
                    ) : (
                        <div className="whitespace-pre-wrap">{aiTrendingProducts || "Nhập từ khóa tìm kiếm để nhận gợi ý sản phẩm đang trending."}</div>
                    )}
                </div>
            </div>

            {/* Product List */}
            <div className="mt-6">
                {isSearching ? (
                    <div className="text-center py-10 text-xl text-pink-500 flex items-center justify-center">
                        <Loader className="w-6 h-6 animate-spin mr-2" /> Đang tìm kiếm sản phẩm...
                    </div>
                ) : sortedProducts.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                        {sortedProducts.map(p => (
                            <div key={p.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-lg transition duration-300 hover:shadow-2xl">
                                <img 
                                    src={p.cover_image_url || `https://placehold.co/400x400/f43f5e/ffffff?text=${p.title.substring(0, 10)}`} 
                                    alt={p.title} 
                                    className="w-full h-40 object-cover"
                                    onError={(e) => e.target.src = `https://placehold.co/400x400/f43f5e/ffffff?text=Product`}
                                />
                                <div className="p-4 space-y-1">
                                    <p className="text-sm font-semibold text-gray-800 line-clamp-2 min-h-[40px]" title={p.title}>{p.title}</p>
                                    <p className="text-base font-extrabold text-red-600">{formatCurrency(p.price)}</p>
                                    <p className="text-xs text-gray-500">Cửa hàng: {p.shop_name}</p>
                                    <p className="text-xs text-teal-600 font-bold">Hoa hồng: {(p.commission_rate * 100).toFixed(2)}%</p>
                                </div>
                                <div className="flex justify-between p-4 pt-0 text-xs">
                                    <button onClick={() => analyzeProductReviews(p)} className="flex items-center text-pink-600 hover:text-pink-800 font-medium transition disabled:text-gray-400" disabled={aiReviewAnalysis?.loading}>
                                        <Zap className="w-4 h-4 mr-1" /> Phân Tích AI
                                    </button>
                                    <a href={p.product_landing_url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:text-indigo-800 font-medium">
                                        Xem &gt;
                                    </a>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-10 text-gray-500">
                        Không tìm thấy sản phẩm nào. Vui lòng nhập từ khóa tìm kiếm.
                    </div>
                )}
            </div>
            {aiReviewAnalysis && <ReviewModal analysis={aiReviewAnalysis} onClose={() => setAiReviewAnalysis(null)} />}
        </div>
    );


    const renderContent = () => {
        if (!isAuthReady) return <div className="p-8 text-center text-xl text-gray-600">Đang tải ứng dụng...</div>;
        // Giữ nguyên Home Page cho tài khoản tạm thời
        if (isAnonymous) return renderHomePage(); 
        
        // Dashboard cho tài khoản đã đăng nhập
        switch (activeTab) {
            case 'dashboard': return renderDashboard();
            case 'transactions': return renderTransactions();
            case 'investments': return renderInvestments();
            case 'reports': return renderReports();
            case 'ai': return renderAiFeatures();
            case 'shopping': return renderSmartShopping(); // Thêm tab Mua Sắm
            default: return renderDashboard();
        }
    };
    
    return (
        <div className="min-h-screen bg-gray-50 font-sans p-4 sm:p-8">
            <header className="mb-8 border-b pb-4 flex flex-col sm:flex-row justify-between items-center">
                <h1 className="text-4xl font-extrabold text-gray-900 flex items-center">
                    <DollarSign className="w-8 h-8 text-indigo-600 mr-2" /> Quản Lý Tài Chính Gia Đình (JSON)
                </h1>
                <div className="flex items-center space-x-3 mt-2 sm:mt-0">
                    <div className="flex items-center text-sm text-gray-500 space-x-1">
                        <User className="w-4 h-4 text-indigo-500" />
                        <span className="font-medium text-gray-800">{userEmail}</span>
                    </div>

                    {isAnonymous ? (
                        <button onClick={() => setShowAuthForm(true)} disabled={loading} className="flex items-center px-3 py-1 bg-indigo-500 text-white text-sm font-semibold rounded-lg hover:bg-indigo-600 transition disabled:bg-gray-400">
                            <Mail className="w-4 h-4 mr-1" /> Đăng nhập / Đăng ký
                        </button>
                    ) : (
                         <button onClick={handleLogout} disabled={loading} className="flex items-center px-3 py-1 bg-red-500 text-white text-sm font-semibold rounded-lg hover:bg-red-600 transition disabled:bg-gray-400">
                            <LogOut className="w-4 h-4 mr-1" /> {loading ? 'Đang thoát...' : 'Đăng xuất'}
                        </button>
                    )}
                </div>
            </header>

            <nav className="mb-8 p-3 bg-white rounded-xl shadow-lg flex flex-wrap gap-2 sm:gap-4">
                <TabButton id="dashboard" label="Tổng Quan" Icon={BarChart2} />
                <TabButton id="transactions" label="Thu Chi" Icon={DollarSign} />
                <TabButton id="investments" label="Đầu Tư" Icon={Briefcase} />
                <TabButton id="reports" label="Báo Cáo" Icon={PiggyBank} />
                <TabButton id="ai" label="AI Gợi Ý" Icon={Zap} />
                <TabButton id="shopping" label="Mua Sắm Thông Minh" Icon={ShoppingCart} /> 
            </nav>

            <main>{renderContent()}</main>

            <CustomModal show={modal.show} title={modal.title} body={modal.body} onConfirm={modal.onConfirm} onClose={() => setModal({ show: false, title: '', body: '', onConfirm: () => {} })}/>
            {aiReviewAnalysis && <ReviewModal analysis={aiReviewAnalysis} onClose={() => setAiReviewAnalysis(null)} />}
            <AuthModal show={showAuthForm} onClose={() => setShowAuthForm(false)} onAction={handleAuthAction} loading={loading} error={message} setMessage={setMessage}/>
        </div>
    );
};

export default App;
