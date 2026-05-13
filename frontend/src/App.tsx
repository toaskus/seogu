import { useEffect, useState, useMemo } from 'react';
import { Store } from './types';
import { Search, MapPin, Phone, CheckCircle2, Store as StoreIcon } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';

// Leaflet 기본 마커 이미지 경로 문제 해결
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

// 선택된 마커용 빨간색 아이콘
const selectedIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

// 지도 뷰를 동적으로 변경하는 컴포넌트
function MapUpdater({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

function App() {
  const [stores, setStores] = useState<Store[]>([]);
  const [filteredStores, setFilteredStores] = useState<Store[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('전체');
  const [couponOnly, setCouponOnly] = useState(false);
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  
  // 지도의 중심좌표 (광주 서구청)
  const [mapCenter, setMapCenter] = useState<[number, number]>([35.1520, 126.8900]);
  const [isMobileListOpen, setIsMobileListOpen] = useState(false);

  useEffect(() => {
    fetch('/stores.json')
      .then(res => {
        if (!res.ok) throw new Error('Data not found');
        return res.json();
      })
      .then(data => {
        setStores(data);
        setFilteredStores(data);
      })
      .catch(err => {
        console.error('Failed to load stores', err);
        setStores([]);
      });
  }, []);

  const categories = useMemo(() => {
    const cats = new Set(stores.map(s => s.category.split('(')[0]));
    return ['전체', ...Array.from(cats)];
  }, [stores]);

  useEffect(() => {
    let result = stores;

    // 카테고리 필터
    if (selectedCategory !== '전체') {
      result = result.filter(s => s.category.startsWith(selectedCategory));
    }

    // 쿠폰 필터
    if (couponOnly) {
      result = result.filter(s => s.note.includes('착한쿠폰'));
    }

    // 검색어 필터
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(s => 
        s.name.toLowerCase().includes(q) || 
        s.address.toLowerCase().includes(q)
      );
    }

    setFilteredStores(result);
  }, [stores, selectedCategory, couponOnly, searchQuery]);

  const handleStoreClick = (store: Store) => {
    setSelectedStore(store);
    if (store.latitude && store.longitude) {
      setMapCenter([store.latitude, store.longitude]);
    }
    // 모바일에서는 리스트를 닫고 지도/모달에 집중하도록
    if (window.innerWidth < 1024) {
      setIsMobileListOpen(false);
    }
  };

  return (
    <div className="flex h-screen flex-col lg:flex-row overflow-hidden bg-white">
      {/* Sidebar / List View */}
      <div className={`
        ${isMobileListOpen ? 'translate-y-0 h-1/2' : 'translate-y-full h-0'}
        lg:translate-y-0 lg:h-full lg:w-96 
        flex flex-col bg-white border-r border-gray-200 z-[1000] 
        transition-all duration-300 absolute bottom-0 left-0 right-0 lg:relative
        shadow-xl lg:shadow-none
      `}>
        {/* Header & Search */}
        <div className="p-4 bg-primary-600 text-white shrink-0">
          <div className="flex items-center gap-2 mb-4">
            <StoreIcon className="w-6 h-6" />
            <h1 className="text-xl font-bold">서구 착한맵 (Leaflet)</h1>
          </div>
          <div className="relative">
            <input
              type="text"
              placeholder="가게명 또는 주소 검색"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-300"
            />
            <Search className="absolute left-3 top-2.5 text-gray-500 w-5 h-5" />
          </div>
        </div>

        {/* Filters */}
        <div className="p-4 border-b border-gray-100 shrink-0">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-gray-700">필터</h2>
            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <input 
                type="checkbox" 
                checked={couponOnly}
                onChange={(e) => setCouponOnly(e.target.checked)}
                className="rounded text-primary-600 focus:ring-primary-500 w-4 h-4"
              />
              <span className={couponOnly ? 'text-primary-600 font-medium' : 'text-gray-600'}>착한쿠폰 사용가능</span>
            </label>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`whitespace-nowrap px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  selectedCategory === cat 
                    ? 'bg-primary-100 text-primary-700 border border-primary-200' 
                    : 'bg-gray-50 text-gray-600 border border-gray-200 hover:bg-gray-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Store List */}
        <div className="flex-1 overflow-y-auto bg-gray-50 p-2 custom-scrollbar">
          <p className="text-xs text-gray-500 mb-2 px-2">검색 결과: {filteredStores.length}건</p>
          {filteredStores.map(store => (
            <div 
              key={store._no}
              onClick={() => handleStoreClick(store)}
              className={`mb-2 p-3 rounded-xl cursor-pointer transition-all border ${
                selectedStore?._no === store._no 
                  ? 'bg-white border-primary-500 shadow-md ring-1 ring-primary-500' 
                  : 'bg-white border-gray-200 hover:border-primary-300 hover:shadow-sm'
              }`}
            >
              <div className="flex justify-between items-start mb-1">
                <h3 className="font-bold text-gray-900 truncate pr-2">{store.name}</h3>
                <span className="text-[10px] px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full shrink-0">
                  {store.category.split('(')[0]}
                </span>
              </div>
              <p className="text-xs text-gray-500 truncate flex items-center gap-1 mt-1.5">
                <MapPin className="w-3 h-3 shrink-0" />
                {store.address}
              </p>
              {store.note.includes('착한쿠폰') && (
                <div className="mt-2 inline-flex items-center gap-1 px-2 py-1 bg-green-50 text-green-700 rounded-md text-[10px] font-medium border border-green-100">
                  <CheckCircle2 className="w-3 h-3" />
                  착한쿠폰
                </div>
              )}
            </div>
          ))}
          {filteredStores.length === 0 && (
            <div className="text-center py-10 text-gray-500 text-sm">
              조건에 맞는 가게가 없습니다.
            </div>
          )}
        </div>
      </div>

      {/* Map Area */}
      <div className="flex-1 relative h-full z-0">
        <MapContainer 
          center={mapCenter} 
          zoom={14} 
          style={{ width: '100%', height: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapUpdater center={mapCenter} />
          
          {filteredStores.map(store => {
            if (!store.latitude || !store.longitude) return null;
            
            const isSelected = selectedStore?._no === store._no;
            
            return (
              <Marker 
                key={store._no}
                position={[store.latitude, store.longitude]}
                icon={isSelected ? selectedIcon : L.Icon.Default.prototype as L.Icon}
                eventHandlers={{
                  click: () => handleStoreClick(store),
                }}
              >
                <Popup>
                  <div className="min-w-[200px]">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] px-2 py-0.5 bg-primary-50 text-primary-700 rounded border border-primary-100">
                        {store.category}
                      </span>
                    </div>
                    <h3 className="font-bold text-gray-900 text-base mb-2 m-0 p-0">{store.name}</h3>
                    
                    <div className="space-y-1 text-xs text-gray-600 mt-2">
                      <p className="flex items-start gap-1.5 m-0 p-0">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-gray-400 mt-0.5" />
                        <span className="leading-tight">{store.address}</span>
                      </p>
                      {store.phone && store.phone !== "없음" && (
                        <p className="flex items-center gap-1.5 m-0 p-0 mt-1">
                          <Phone className="w-3.5 h-3.5 shrink-0 text-gray-400" />
                          <a href={`tel:${store.phone}`} className="text-primary-600 hover:underline">
                            {store.phone}
                          </a>
                        </p>
                      )}
                    </div>

                    {store.note.includes('착한쿠폰') && (
                      <div className="mt-3 bg-green-50 text-green-700 text-xs font-medium py-1.5 px-2 rounded flex items-center justify-center gap-1 border border-green-100">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        착한쿠폰 사용가능 매장
                      </div>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>

        {/* Mobile Toggle Button */}
        <button 
          className="lg:hidden absolute bottom-6 right-6 z-[2000] bg-primary-600 text-white p-4 rounded-full shadow-xl hover:bg-primary-700 transition-colors flex items-center justify-center"
          onClick={() => setIsMobileListOpen(!isMobileListOpen)}
        >
          {isMobileListOpen ? (
            <MapPin className="w-6 h-6" />
          ) : (
            <div className="flex items-center gap-2 font-bold">
              <Search className="w-5 h-5" />
              <span>목록 보기</span>
            </div>
          )}
        </button>
        
        {/* Missing Coordinates Warning */}
        {stores.length > 0 && !stores.some(s => s.latitude) && (
          <div className="absolute inset-0 z-[2000] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 pointer-events-none">
            <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl text-center pointer-events-auto">
              <div className="w-16 h-16 bg-red-100 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <MapPin className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">마커 좌표가 없습니다</h2>
              <p className="text-sm text-gray-600 mb-4 text-left">
                가게 데이터에 위경도 좌표가 없습니다.<br/><br/>
                <b>해결 방법:</b><br/>
                <code className="bg-gray-100 px-1 py-0.5 rounded text-red-500">python preprocess.py</code> 스크립트를 실행하여 
                무료 주소 변환(Nominatim)을 진행해 주세요.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
