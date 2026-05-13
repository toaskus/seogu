import csv
import json
import os
import time
from geopy.geocoders import Nominatim
from geopy.exc import GeocoderTimedOut

CSV_FILE = "seogu_stores.csv"
JSON_FILE = "frontend/public/stores.json"

def get_lat_lng_nominatim(geolocator, address):
    """
    OpenStreetMap의 Nominatim을 사용하여 주소를 위경도로 변환합니다.
    주의: 무료 API이며 초당 1회의 요청 제한이 있습니다.
    """
    try:
        # Nominatim은 '광주광역시 서구' 등 지역명이 있으면 더 잘 찾습니다.
        if "광주" not in address:
            address = f"광주광역시 {address}"
            
        location = geolocator.geocode(address, timeout=10)
        if location:
            return location.latitude, location.longitude
    except GeocoderTimedOut:
        # 타임아웃 발생 시 조금 더 기다렸다가 재시도
        time.sleep(2)
        try:
            location = geolocator.geocode(address, timeout=10)
            if location:
                return location.latitude, location.longitude
        except:
            pass
    except Exception as e:
        pass
        
    return None, None

def main():
    print("=========================================================")
    print("오픈소스 무료 지도 API(Leaflet) 구동을 위한 좌표 변환(Geocoding)을 시작합니다.")
    print("이 작업은 OpenStreetMap Nominatim 서버를 사용합니다.")
    print("※ 주의: 무료 서버 정책에 따라 초당 1개의 주소만 변환 가능하므로,")
    print("   1,600여 개의 데이터를 모두 변환하려면 약 30분이 소요됩니다.")
    print("※ 한국 주소 검색 정확도가 상용 서비스(카카오 등)에 비해 낮을 수 있습니다.")
    print("=========================================================\n")

    # geolocator 초기화 (user_agent는 유니크하게 설정 필수)
    geolocator = Nominatim(user_agent="gwangju_seogu_store_locator_bot_1.0")
    
    stores = []
    
    # 1. CSV 데이터 읽기
    try:
        with open(CSV_FILE, mode='r', encoding='utf-8-sig') as f:
            reader = csv.DictReader(f)
            for row in reader:
                stores.append(row)
    except Exception as e:
        print(f"CSV 파일을 읽는 중 오류 발생: {e}")
        return

    print(f"총 {len(stores)}개의 가게 데이터를 로드했습니다.")
    
    # 2. 좌표 변환
    processed_stores = []
    success_count = 0
    fail_count = 0
    
    # 테스트를 위해 처음 몇 개만 진행하거나 전체를 진행
    # 사용자가 원할 때 언제든 중단(Ctrl+C)할 수 있도록 JSON을 중간중간 저장하는 것이 좋습니다만,
    # 여기서는 스크립트 특성상 전체 순회합니다.
    
    for i, store in enumerate(stores):
        address = store.get("address", "").strip()
        
        if not address:
            continue
            
        # 괄호 안의 상세 주소나 층/호수는 지오코딩 실패 원인이 될 수 있으므로 정제
        clean_address = address.split(',')[0].split('(')[0].strip()
        
        lat, lng = get_lat_lng_nominatim(geolocator, clean_address)
        
        if lat and lng:
            store["latitude"] = lat
            store["longitude"] = lng
            success_count += 1
        else:
            fail_count += 1
            # 좌표가 없는 경우
            store["latitude"] = None
            store["longitude"] = None
            
        processed_stores.append(store)
        
        if (i + 1) % 20 == 0:
            print(f"{i + 1}개 처리 완료... (성공: {success_count}, 실패: {fail_count})")
            # 진행 중 백업 저장
            os.makedirs(os.path.dirname(JSON_FILE), exist_ok=True)
            with open(JSON_FILE, mode='w', encoding='utf-8') as f:
                json.dump(processed_stores, f, ensure_ascii=False, indent=2)
            
        # Nominatim API 정책 준수 (1초 대기)
        time.sleep(1.2)

    print(f"\n좌표 변환 완료. 성공: {success_count}, 실패: {fail_count}")
    
    # 3. 최종 JSON 파일로 저장
    os.makedirs(os.path.dirname(JSON_FILE), exist_ok=True)
    with open(JSON_FILE, mode='w', encoding='utf-8') as f:
        json.dump(processed_stores, f, ensure_ascii=False, indent=2)
        
    print(f"데이터가 {JSON_FILE}에 성공적으로 저장되었습니다.")

if __name__ == "__main__":
    main()
