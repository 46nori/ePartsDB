import { useState, useEffect } from 'react';
import { SearchSection } from './components/SearchSection';
import { PartsTable } from './components/PartsTable';
import { PartDetailModal } from './components/PartDetailModal';
import { PartEditModal } from './components/PartEditModal';
import { PartAddModal } from './components/PartAddModal';
import { CategoryEditModal } from './components/CategoryEditModal';
import { ActionButtons } from './components/ActionButtons';
import { DatabaseManager } from './utils/database';
import { detectEnvironment } from './utils/environment';
import { PartWithInventory, Category, SearchTab, Environment } from './types';
import { AlertTriangle, Database, Server } from 'lucide-react';

function App() {
  const [dbManager] = useState(() => new DatabaseManager());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detectedEnvironment] = useState<Environment>(() => detectEnvironment());
  const [isSampleData, setIsSampleData] = useState(false);
  // サンプルデータを実際の在庫と誤認して編集しないよう、読み取り専用にする
  const environment: Environment = isSampleData ? 'remote' : detectedEnvironment;
  const [categories, setCategories] = useState<Category[]>([]);
  const [parts, setParts] = useState<PartWithInventory[]>([]);
  const [activeTab, setActiveTab] = useState<SearchTab>('category');
  const [keyword, setKeyword] = useState('');
  const [searchedKeyword, setSearchedKeyword] = useState<string | null>(null); // 検索を実行したキーワード（未検索は null）
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [selectedPart, setSelectedPart] = useState<PartWithInventory | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCategoryEditModalOpen, setIsCategoryEditModalOpen] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    const initApp = async () => {
      try {
        setIsLoading(true);
        await dbManager.initialize();
        setIsSampleData(dbManager.getUseSampleData());
        loadData();
        setHasChanges(dbManager.getHasChanges());
        setIsLoading(false);
      } catch (err) {
        console.error('アプリケーションの初期化に失敗しました:', err);
        setError('アプリケーションの初期化に失敗しました。');
        setIsLoading(false);
      }
    };

    initApp();
  }, [dbManager]);

  // 未同期の変更があるままページを離れようとしたら警告する
  useEffect(() => {
    if (!hasChanges) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = ''; // 古いブラウザ向け
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasChanges]);

  const loadData = () => {
    setCategories(dbManager.getCategories());
    // 初期状態では結果を表示しない
    setParts([]);
  };

  const handleSearch = () => {
    if (activeTab === 'keyword') {
      setParts(dbManager.getPartsWithInventory(undefined, keyword));
      setSearchedKeyword(keyword);
      setSelectedCategoryId(null);
    }
  };

  const handleCategorySelect = (categoryId: number) => {
    setParts(dbManager.getPartsWithInventory(categoryId));
    setSelectedCategoryId(categoryId);
    setKeyword('');
    setSearchedKeyword(null);
    setActiveTab('category');
  };

  const refreshSearchResults = () => {
    // 現在の検索条件に基づいて結果を再取得
    if (selectedCategoryId) {
      setParts(dbManager.getPartsWithInventory(selectedCategoryId));
    } else if (searchedKeyword !== null) {
      // キーワード検索を実行済みの場合（キーワード未指定の全検索も含む）
      setParts(dbManager.getPartsWithInventory(undefined, searchedKeyword));
    }
    // どちらでもない場合は結果をクリアしない（現在の状態を維持）
  };

  const handleQuantityChange = (partId: number, quantity: number) => {
    if (environment === 'local') {
      dbManager.updateInventoryQuantity(partId, quantity);
      refreshSearchResults(); // 検索結果を維持して再取得
      setHasChanges(dbManager.getHasChanges());
    }
  };

  const handlePartDetail = (part: PartWithInventory) => {
    setSelectedPart(part);
    setIsDetailModalOpen(true);
  };

  const handlePartEdit = (part: PartWithInventory) => {
    setSelectedPart(part);
    setIsEditModalOpen(true);
  };

  const handlePartSave = (partId: number, updatedPart: Partial<PartWithInventory>): boolean => {
    if (environment === 'local') {
      const success = dbManager.updatePart(partId, updatedPart);
      if (success) {
        refreshSearchResults(); // 検索結果を更新
        
        // 詳細モーダルが開いている場合、最新のデータでselectedPartを更新
        if (selectedPart && selectedPart.id === partId) {
          // データベースから最新のパーツデータを取得
          const updatedSelectedPart = dbManager.getPartById(partId);
          if (updatedSelectedPart) {
            setSelectedPart(updatedSelectedPart);
          }
        }
        
        const newHasChanges = dbManager.getHasChanges();
        setHasChanges(newHasChanges);
        return true;
      }
      alert('パーツの更新に失敗しました。');
    }
    return false;
  };

  const handlePartDelete = (partId: number) => {
    if (environment === 'local' && window.confirm('このパーツを削除してもよろしいですか？')) {
      const success = dbManager.deletePart(partId);
      if (success) {
        refreshSearchResults(); // 検索結果を更新
        const newHasChanges = dbManager.getHasChanges();
        setHasChanges(newHasChanges);
      } else {
        alert('パーツの削除に失敗しました。');
      }
    }
  };

  const handleAddPart = () => {
    if (environment === 'local') {
      setIsAddModalOpen(true);
    }
  };

  const handlePartAdd = (newPart: Omit<PartWithInventory, 'id' | 'created_at'>): boolean => {
    if (environment === 'local') {
      const success = dbManager.addPart(newPart);
      if (success) {
        refreshSearchResults(); // 検索結果を更新
        const newHasChanges = dbManager.getHasChanges();
        setHasChanges(newHasChanges);
        return true;
      }
      alert('パーツの追加に失敗しました。');
    }
    return false;
  };

  const handleUndo = async () => {
    if (window.confirm('最後に同期（ダウンロード）した後の変更をすべて取り消してもよろしいですか？')) {
      await dbManager.resetDatabase();
      setCategories(dbManager.getCategories()); // カテゴリのみ更新
      refreshSearchResults(); // 検索結果を維持して再取得
      setHasChanges(dbManager.getHasChanges());
    }
  };

  const handleSync = async () => {
    try {
      const success = await dbManager.downloadDatabase();
      if (success) {
        // 同期処理完了後に状態を更新
        const newHasChanges = dbManager.getHasChanges();
        setHasChanges(newHasChanges);
      } else {
        alert('ダウンロードに失敗しました。');
      }
    } catch (error) {
      console.error('同期処理エラー:', error);
      alert('ダウンロードに失敗しました。');
    }
  };

  const handleTabChange = (tab: SearchTab) => {
    setActiveTab(tab);
    setKeyword('');
    setSearchedKeyword(null);
    setSelectedCategoryId(null);
    setParts([]); // タブ切り替え時は検索結果をクリア
  };

  const handleCategoryEdit = () => {
    setIsCategoryEditModalOpen(true);
  };

  // 削除されるカテゴリと所属パーツの件数を示して確認する
  const confirmCategoryDeletion = (deletedCategoryIds: number[]): boolean => {
    if (deletedCategoryIds.length === 0) return true;

    const lines = deletedCategoryIds.map(id => {
      const name = categories.find(c => c.id === id)?.name ?? `ID ${id}`;
      return `・${name}（パーツ ${dbManager.getPartsWithInventory(id).length}件）`;
    });
    return window.confirm(
      `次のカテゴリを、所属するパーツと在庫情報ごと削除します。よろしいですか？\n\n${lines.join('\n')}`
    );
  };

  const handleCategorySave = (updatedCategories: Category[], deletedCategoryIds: number[]): boolean => {
    if (environment === 'local' && confirmCategoryDeletion(deletedCategoryIds)) {
      const success = dbManager.updateCategories(updatedCategories, deletedCategoryIds);
      if (success) {
        setCategories(dbManager.getCategories());
        if (selectedCategoryId && deletedCategoryIds.includes(selectedCategoryId)) {
          // 表示中のカテゴリが削除された場合は、カテゴリの選択に戻す
          setSelectedCategoryId(null);
          setParts([]);
        } else {
          refreshSearchResults();
        }
        setHasChanges(dbManager.getHasChanges());
        return true;
      }
      alert('カテゴリの更新に失敗しました。');
    }
    return false;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <Database className="w-12 h-12 text-blue-500 mx-auto mb-4 animate-pulse" />
          <p className="text-gray-600">データベースを読み込み中...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <Server className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <p className="text-red-600">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">
                電子パーツ在庫管理システム
              </h2>
              <p className="text-gray-600 mt-2">
                環境: {detectedEnvironment === 'local' ? 'ローカル' : 'リモート'} - {
                  environment === 'local'
                  ? '編集・追加・削除が可能です'
                  : '読み取り専用モードです'}
              </p>
            </div>
          </div>
        </div>

        {isSampleData && (
          <div role="alert" className="bg-red-50 border border-red-300 rounded-lg p-4 mb-6 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
            <div className="text-sm text-red-800">
              <p className="font-medium">データベースを読み込めなかったため、サンプルデータを表示しています。</p>
              <p className="mt-1">実際の在庫ではなく、編集もできません。ページを再読み込みしてください。</p>
            </div>
          </div>
        )}

        {/* Action Buttons (Local mode only) */}
        <ActionButtons
          environment={environment}
          hasChanges={hasChanges}
          onUndo={handleUndo}
          onSync={handleSync}
          onAddPart={handleAddPart}
          onCategoryEdit={handleCategoryEdit}
        />

        {/* Search Section */}
        <SearchSection
          activeTab={activeTab}
          onTabChange={handleTabChange}
          keyword={keyword}
          onKeywordChange={setKeyword}
          onSearch={handleSearch}
          categories={categories}
          onCategorySelect={handleCategorySelect}
          hasSearchResults={parts.length > 0}
        />

        {/* Results Info */}
        {parts.length > 0 && (
          <div className="mb-4">
            <p className="text-sm text-gray-600">
              {selectedCategoryId
                ? `カテゴリ: ${categories.find(c => c.id === selectedCategoryId)?.name || 'Unknown'}`
                : searchedKeyword
                  ? `キーワード: "${searchedKeyword}"`
                  : '検索結果'} の検索結果: {parts.length}件
            </p>
          </div>
        )}

        {/* Parts Table */}
        {parts.length > 0 ? (
          <PartsTable
            parts={parts}
            environment={environment}
            categories={categories}
            showCategoryColumn={activeTab === 'keyword'}
            onQuantityChange={handleQuantityChange}
            onPartDetail={handlePartDetail}
            onPartEdit={handlePartEdit}
            onPartDelete={handlePartDelete}
          />
        ) : (
          (selectedCategoryId || searchedKeyword !== null) && (
            <div className="bg-white rounded-lg shadow-md p-8 text-center text-gray-500">
              <div>
                <p className="text-lg font-medium text-gray-600 mb-2">検索結果が見つかりませんでした</p>
                <p className="text-sm">別のキーワードやカテゴリで再度お試しください。</p>
              </div>
            </div>
          )
        )}

        {/* Part Detail Modal */}
        <PartDetailModal
          part={selectedPart}
          isOpen={isDetailModalOpen}
          onClose={() => {
            setIsDetailModalOpen(false);
            setSelectedPart(null);
          }}
          categories={categories}
        />

        {/* Part Edit Modal */}
        <PartEditModal
          part={selectedPart}
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            setSelectedPart(null);
          }}
          onSave={handlePartSave}
          categories={categories}
        />

        {/* Part Add Modal */}
        <PartAddModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onAdd={handlePartAdd}
          categories={categories}
        />

        {/* Category Edit Modal */}
        <CategoryEditModal
          isOpen={isCategoryEditModalOpen}
          onClose={() => setIsCategoryEditModalOpen(false)}
          onSave={handleCategorySave}
          categories={categories}
        />
      </div>
    </div>
  );
}

export default App;
