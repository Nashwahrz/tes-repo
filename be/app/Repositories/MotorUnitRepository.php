<?php

namespace App\Repositories;

use App\Enums\RoleEnum;
use App\Models\MotorDistribution;
use App\Models\MotorDistributionItem;
use App\Models\MotorStock;
use App\Models\MotorUnit;
use App\Models\MotorUnitMovement;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Auth;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class MotorUnitRepository
{
    /**
     * Ambil daftar unit fisik motor terpaginasi (filter nomor rangka, nomor mesin, item_code, dealer, status).
     */
    public function index(
        int $perPage = 10,
        ?string $search = null,
        ?int $dealerId = null,
        ?string $itemCode = null,
        ?int $stockId = null,
        ?string $status = null,
        bool $unassignedDealer = false
    ): LengthAwarePaginator {
        $query = $this->buildFilteredQuery($search, $dealerId, $itemCode, $stockId, $status, $unassignedDealer);

        if ($unassignedDealer) {
            $query->orderByRaw('tgl_surat_jalan ASC NULLS LAST')->orderBy('id', 'asc');
        } else {
            $query->latest('id');
        }

        return $query->paginate($perPage)->withQueryString();
    }

    /**
     * Ambil daftar unit fisik motor yang sudah memiliki dealer tujuan untuk kebutuhan laporan PDF.
     *
     * @return \Illuminate\Database\Eloquent\Collection<int, MotorUnit>
     */
    public function getDistributedUnits(
        ?string $search = null,
        ?int $dealerId = null,
        ?string $itemCode = null,
        ?int $stockId = null,
        ?string $status = null
    ) {
        return $this->buildFilteredQuery($search, $dealerId, $itemCode, $stockId, $status)
            ->whereNotNull('dealer_id')
            ->whereHas('dealer', fn ($q) => $q->where('dealer_name', '!=', 'Main Dealer'))
            ->latest('id')
            ->get();
    }

    /**
     * Export daftar unit fisik motor ke format Excel (.xlsx) sesuai filter aktif.
     */
    public function exportToExcel(
        ?string $search = null,
        ?int $dealerId = null,
        ?string $itemCode = null,
        ?int $stockId = null,
        ?string $status = null
    ): string {
        $units = $this->buildFilteredQuery($search, $dealerId, $itemCode, $stockId, $status)
            ->latest('id')
            ->get();

        $spreadsheet = new Spreadsheet();
        $sheet       = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Data Unit Motor');

        $headers = [
            'No',
            'dealer_id',
            'nama_dealer',
            'item_code',
            'market_name',
            'tahun_produksi',
            'harga_otr_hitam',
            'harga_otr_merah',
            'nomor_rangka',
            'nomor_mesin',
            'status',
            'tanggal_terjual',
        ];
        $columns = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];

        foreach ($headers as $index => $headerTitle) {
            $col = $columns[$index];
            $sheet->setCellValue("{$col}1", $headerTitle);
            $sheet->getStyle("{$col}1")->getFont()->setBold(true);
        }

        $rowNumber = 2;
        foreach ($units as $i => $unit) {
            $sheet->setCellValue("A{$rowNumber}", $i + 1);
            $sheet->setCellValue("B{$rowNumber}", $unit->dealer_id);
            $sheet->setCellValue("C{$rowNumber}", $unit->dealer?->dealer_name ?? 'Main Dealer');
            $sheet->setCellValueExplicit("D{$rowNumber}", (string) $unit->item_code, DataType::TYPE_STRING);
            $sheet->setCellValue("E{$rowNumber}", $unit->motor?->market_name ?? '-');
            $sheet->setCellValue("F{$rowNumber}", $unit->tahun_produksi ?? $unit->motor_price?->tahun_produksi);
            $sheet->setCellValue("G{$rowNumber}", $unit->motor_price?->otr_hitam);
            $sheet->setCellValue("H{$rowNumber}", $unit->motor_price?->otr_merah);
            $sheet->setCellValueExplicit("I{$rowNumber}", (string) $unit->nomor_rangka, DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("J{$rowNumber}", (string) $unit->nomor_mesin, DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("K{$rowNumber}", (string) $unit->status, DataType::TYPE_STRING);
            $sheet->setCellValue("L{$rowNumber}", $unit->tanggal_terjual?->format('Y-m-d H:i:s'));
            $rowNumber++;
        }

        foreach ($columns as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        $writer = new Xlsx($spreadsheet);
        ob_start();
        $writer->save('php://output');

        return (string) ob_get_clean();
    }

    private function buildFilteredQuery(
        ?string $search = null,
        ?int $dealerId = null,
        ?string $itemCode = null,
        ?int $stockId = null,
        ?string $status = null,
        bool $unassignedDealer = false
    ): Builder {
        $query = MotorUnit::query()
            ->with([
                'motor:item_code,type_code,type_description,color_code,color_description,market_name,class',
                'motorPrices' => fn ($q) => $q->where('status', true)->orderByDesc('tahun_produksi'),
                'dealer:id,dealer_name,address',
                'tempMotor.dikunciOleh:id,name,email',
            ]);

        $isDealerScoped = Auth::check()
            && Auth::user()->fk_dealer
            && (Auth::user()->relationLoaded('role') ? Auth::user()->role?->role_name : Auth::user()->role()->value('role_name')) !== RoleEnum::SuperAdmin->value;

        if ($unassignedDealer && ! $isDealerScoped) {
            $mainDealerId = \App\Models\Dealer::withoutGlobalScopes()
                ->where('dealer_name', 'Main Dealer')
                ->value('id');

            $query->where(function ($q) use ($mainDealerId) {
                $q->whereNull('dealer_id');
                if ($mainDealerId) {
                    $q->orWhere('dealer_id', $mainDealerId);
                }
            });
        } else {
            $this->applyDealerScope($query, $dealerId);
        }

        if ($itemCode !== null && trim($itemCode) !== '') {
            $query->where('item_code', strtoupper(trim($itemCode)));
        }

        if ($stockId !== null && $stockId > 0) {
            $stock = MotorStock::query()->find($stockId);
            if ($stock) {
                $query->where('item_code', $stock->item_code);
                if ($stock->dealer_id === null) {
                    $query->whereNull('dealer_id');
                } else {
                    $query->where('dealer_id', $stock->dealer_id);
                }
            } else {
                $query->where('id', 0);
            }
        }

        if ($status !== null && $status !== '') {
            $query->where('status', strtoupper(trim($status)));
        }

        if ($status !== null && trim($status) !== '') {
            $query->where('status', strtoupper(trim($status)));
        }

        if ($search !== null && trim($search) !== '') {
            $term = trim($search);
            $query->where(function ($q) use ($term) {
                $q->where('nomor_rangka', 'ILIKE', "%{$term}%")
                    ->orWhere('nomor_mesin', 'ILIKE', "%{$term}%")
                    ->orWhere('item_code', 'ILIKE', "%{$term}%")
                    ->orWhereHas('motor', function ($mq) use ($term) {
                        $mq->where('type_code', 'ILIKE', "%{$term}%")
                            ->orWhere('market_name', 'ILIKE', "%{$term}%");
                    })
                    ->orWhereHas('dealer', function ($dq) use ($term) {
                        $dq->where('dealer_name', 'ILIKE', "%{$term}%");
                    });
            });
        }

        return $query;
    }

    /**
     * Cari unit fisik berdasarkan ID.
     */
    public function findById(int|string $id, bool $withMovements = false): ?MotorUnit
    {
        $relations = [
            'motor',
            'motorPrices' => fn ($q) => $q->where('status', true)->orderByDesc('tahun_produksi'),
            'dealer',
            'tempMotor.dikunciOleh:id,name,email',
        ];

        if ($withMovements) {
            $relations['movements'] = fn ($q) => $q->with('user:id,name,email')->latest('id');
        }

        $query = MotorUnit::query()->with($relations);
        $this->applyDealerScope($query);

        return $query->find($id);
    }

    /**
     * Cari unit fisik berdasarkan Nomor Rangka.
     */
    public function findByNomorRangka(string $nomorRangka): ?MotorUnit
    {
        return MotorUnit::query()
            ->with(['motor', 'motorPrices' => fn ($q) => $q->where('status', true)->orderByDesc('tahun_produksi'), 'dealer', 'tempMotor.dikunciOleh:id,name,email'])
            ->where('nomor_rangka', strtoupper(trim($nomorRangka)))
            ->first();
    }

    /**
     * Cari unit fisik berdasarkan Nomor Mesin.
     */
    public function findByNomorMesin(string $nomorMesin): ?MotorUnit
    {
        return MotorUnit::query()
            ->with(['motor', 'motorPrices' => fn ($q) => $q->where('status', true)->orderByDesc('tahun_produksi'), 'dealer', 'tempMotor.dikunciOleh:id,name,email'])
            ->where('nomor_mesin', strtoupper(trim($nomorMesin)))
            ->first();
    }

    /**
     * Ambil riwayat mutasi / pergerakan unit fisik.
     */
    public function getMovements(int $motorUnitId, int $perPage = 15): LengthAwarePaginator
    {
        return MotorUnitMovement::query()
            ->with(['user:id,name,email', 'motor:item_code,market_name', 'dealer:id,dealer_name'])
            ->where('motor_unit_id', $motorUnitId)
            ->latest('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Ambil seluruh log pergerakan unit fisik motor lintas unit (terpaginasi & terfilter).
     */
    public function getAllMovements(
        int $perPage = 15,
        ?string $search = null,
        ?int $dealerId = null,
        ?string $itemCode = null,
        ?string $jenisPergerakan = null,
        ?int $motorUnitId = null
    ): LengthAwarePaginator {
        $query = MotorUnitMovement::query()
            ->with([
                'unit:id,nomor_rangka,nomor_mesin,status',
                'user:id,name,email',
                'motor:item_code,type_code,market_name,color_description',
                'dealer:id,dealer_name',
            ]);

        $this->applyDealerScope($query, $dealerId);

        if ($motorUnitId !== null && $motorUnitId > 0) {
            $query->where('motor_unit_id', $motorUnitId);
        }

        if ($itemCode !== null && trim($itemCode) !== '') {
            $query->where('item_code', strtoupper(trim($itemCode)));
        }

        if ($jenisPergerakan !== null && trim($jenisPergerakan) !== '') {
            $query->where('jenis_pergerakan', strtoupper(trim($jenisPergerakan)));
        }

        if ($status !== null && trim($status) !== '') {
            $query->where('status', strtoupper(trim($status)));
        }

        if ($search !== null && trim($search) !== '') {
            $term = trim($search);
            $query->where(function ($q) use ($term) {
                $q->where('item_code', 'ILIKE', "%{$term}%")
                    ->orWhere('jenis_pergerakan', 'ILIKE', "%{$term}%")
                    ->orWhere('catatan', 'ILIKE', "%{$term}%")
                    ->orWhereHas('unit', function ($uq) use ($term) {
                        $uq->where('nomor_rangka', 'ILIKE', "%{$term}%")
                            ->orWhere('nomor_mesin', 'ILIKE', "%{$term}%");
                    })
                    ->orWhereHas('motor', function ($mq) use ($term) {
                        $mq->where('market_name', 'ILIKE', "%{$term}%")
                            ->orWhere('type_code', 'ILIKE', "%{$term}%");
                    })
                    ->orWhereHas('dealer', function ($dq) use ($term) {
                        $dq->where('dealer_name', 'ILIKE', "%{$term}%");
                    })
                    ->orWhereHas('user', function ($usq) use ($term) {
                        $usq->where('name', 'ILIKE', "%{$term}%");
                    });
            });
        }

        return $query->latest('id')->paginate($perPage)->withQueryString();
    }

    private function applyDealerScope($query, ?int $filterDealerId = null): void
    {
        if (Auth::check()) {
            $user = Auth::user();
            $roleName = $user->relationLoaded('role')
                ? $user->role?->role_name
                : $user->role()->value('role_name');

            if ($roleName !== RoleEnum::SuperAdmin->value && $user->fk_dealer) {
                $query->where('dealer_id', $user->fk_dealer);
                return;
            }
        }

        if ($filterDealerId !== null && $filterDealerId > 0) {
            $query->where('dealer_id', $filterDealerId);
        }
    }

    /**
     * Ambil daftar transaksi distribusi per batch_code (terpaginasi).
     */
    public function getDistributionBatches(
        int $perPage = 15,
        ?int $dealerId = null,
        ?string $search = null,
        ?string $status = null
    ): LengthAwarePaginator {
        $query = MotorDistribution::query()
            ->with([
                'dealer:id,dealer_name',
                'distributedBy:id,name',
                'confirmedBy:id,name',
            ])
            ->withCount([
                'items as total_units',
                'items as pending_confirm_count' => fn (Builder $q) => $q->where('status', MotorDistributionItem::STATUS_IN_TRANSIT),
                'items as confirmed_count' => fn (Builder $q) => $q->where('status', MotorDistributionItem::STATUS_CONFIRMED),
                'items as pending_return_count' => fn (Builder $q) => $q->where('status', MotorDistributionItem::STATUS_PENDING_RETURN),
                'items as returned_count' => fn (Builder $q) => $q->whereIn('status', [MotorDistributionItem::STATUS_PENDING_RETURN, MotorDistributionItem::STATUS_RETURNED]),
            ])
            ->whereHas('dealer', fn (Builder $q) => $q->where('dealer_name', '!=', 'Main Dealer'));

        if (Auth::check()) {
            $user = Auth::user();
            $roleName = $user->relationLoaded('role')
                ? $user->role?->role_name
                : $user->role()->value('role_name');

            if ($roleName !== RoleEnum::SuperAdmin->value) {
                if ($user->fk_dealer) {
                    $query->where('dealer_id', $user->fk_dealer);
                } else {
                    $query->whereRaw('1 = 0');
                }
            } elseif ($dealerId !== null && $dealerId > 0) {
                $query->where('dealer_id', $dealerId);
            }
        } elseif ($dealerId !== null && $dealerId > 0) {
            $query->where('dealer_id', $dealerId);
        }

        if ($status !== null && trim($status) !== '') {
            $query->where('status', strtoupper(trim($status)));
        }

        if ($search !== null && trim($search) !== '') {
            $term = trim($search);
            $query->where(function (Builder $q) use ($term) {
                $q->where('batch_code', 'ILIKE', "%{$term}%")
                    ->orWhere('catatan', 'ILIKE', "%{$term}%")
                    ->orWhereHas('dealer', fn (Builder $dq) => $dq->where('dealer_name', 'ILIKE', "%{$term}%"));
            });
        }

        $paginator = $query->orderByDesc('distributed_at')->orderByDesc('id')->paginate($perPage)->withQueryString();

        return $paginator->through(function (MotorDistribution $row) {
            return (object) [
                'id'                    => $row->id,
                'batch_code'            => $row->batch_code,
                'dealer_id'             => $row->dealer_id,
                'dealer_name'           => $row->dealer?->dealer_name,
                'user_id'               => $row->distributed_by,
                'distributed_by'        => $row->distributedBy?->name,
                'confirmed_by'          => $row->confirmed_by,
                'confirmed_by_name'     => $row->confirmedBy?->name,
                'catatan'               => $row->catatan,
                'total_units'           => (int) $row->total_units,
                'pending_confirm_count' => (int) $row->pending_confirm_count,
                'confirmed_count'       => (int) $row->confirmed_count,
                'pending_return_count'  => (int) $row->pending_return_count,
                'returned_count'        => (int) $row->returned_count,
                'status'                => $row->status,
                'status_label'          => $row->status_label,
                'distributed_at'        => $row->distributed_at,
                'confirmed_at'          => $row->confirmed_at,
            ];
        });
    }

    /**
     * Ambil detail 1 transaksi distribusi beserta daftar unitnya (JSON, dibatasi dealer untuk non-SuperAdmin).
     */
    public function getDistributionDetail(string $batchCode): ?MotorDistribution
    {
        $query = MotorDistribution::query()
            ->with([
                'dealer:id,dealer_name,address',
                'distributedBy:id,name,email',
                'confirmedBy:id,name,email',
                'items' => fn ($q) => $q->orderBy('id'),
                'items.unit:id,dealer_id,item_code,tahun_produksi,kode_do,no_surat_jalan,tgl_surat_jalan,no_polisi,kode_negara,nomor_rangka,nomor_mesin,status',
                'items.unit.motor:item_code,type_code,type_description,color_code,color_description,market_name,class',
            ])
            ->where('batch_code', $batchCode);

        if (Auth::check()) {
            $user     = Auth::user();
            $roleName = $user->relationLoaded('role')
                ? $user->role?->role_name
                : $user->role()->value('role_name');

            if ($roleName !== RoleEnum::SuperAdmin->value) {
                if ($user->fk_dealer) {
                    $query->where('dealer_id', $user->fk_dealer);
                } else {
                    $query->whereRaw('1 = 0');
                }
            }
        }

        return $query->first();
    }

    /**
     * Ambil detail unit pada satu transaksi distribusi (batch_code).
     *
     * @return \Illuminate\Database\Eloquent\Collection<int, MotorUnitMovement>
     */
    public function getDistributionBatchMovements(string $batchCode)
    {
        $query = MotorUnitMovement::query()
            ->with([
                'unit.motor:item_code,type_code,type_description,color_code,color_description,market_name,class',
                'unit.dealer:id,dealer_name,address',
                'dealer:id,dealer_name,address',
                'user:id,name,email',
            ])
            ->where('batch_code', $batchCode)
            ->whereNotNull('dealer_id')
            ->whereHas('dealer', fn ($q) => $q->where('dealer_name', '!=', 'Main Dealer'));

        $this->applyDealerScope($query);

        return $query->orderBy('id')->get();
    }

    /**
     * Ambil daftar batch distribusi yang memiliki unit retur menunggu konfirmasi Main Dealer (PENDING_RETURN).
     */
    public function getIncomingReturns(int $perPage = 15, ?string $search = null): LengthAwarePaginator
    {
        $query = MotorDistribution::query()
            ->with([
                'dealer:id,dealer_name,address',
                'distributedBy:id,name,email',
                'confirmedBy:id,name,email',
                'items' => fn ($q) => $q->where('status', MotorDistributionItem::STATUS_PENDING_RETURN)->orderBy('id'),
                'items.unit:id,dealer_id,item_code,tahun_produksi,kode_do,no_surat_jalan,tgl_surat_jalan,no_polisi,kode_negara,nomor_rangka,nomor_mesin,status',
                'items.unit.motor:item_code,type_code,type_description,color_code,color_description,market_name,class',
            ])
            ->withCount([
                'items as pending_return_count' => fn (Builder $q) => $q->where('status', MotorDistributionItem::STATUS_PENDING_RETURN),
            ])
            ->whereHas('items', fn (Builder $q) => $q->where('status', MotorDistributionItem::STATUS_PENDING_RETURN));

        if ($search !== null && trim($search) !== '') {
            $term = trim($search);
            $query->where(function (Builder $q) use ($term) {
                $q->where('batch_code', 'ILIKE', "%{$term}%")
                    ->orWhereHas('dealer', fn (Builder $dq) => $dq->where('dealer_name', 'ILIKE', "%{$term}%"))
                    ->orWhereHas('items.unit', function (Builder $uq) use ($term) {
                        $uq->where('nomor_rangka', 'ILIKE', "%{$term}%")
                            ->orWhere('nomor_mesin', 'ILIKE', "%{$term}%")
                            ->orWhere('item_code', 'ILIKE', "%{$term}%");
                    });
            });
        }

        return $query->latest('updated_at')->paginate($perPage)->withQueryString();
    }

    /**
     * Ambil detail unit yang diretur (PENDING_RETURN / RETURNED) dalam 1 batch distribusi.
     */
    public function getReturnBatchDetail(string $batchCode): ?MotorDistribution
    {
        return MotorDistribution::query()
            ->with([
                'dealer:id,dealer_name,address',
                'distributedBy:id,name,email',
                'confirmedBy:id,name,email',
                'items' => fn ($q) => $q
                    ->whereIn('status', [MotorDistributionItem::STATUS_PENDING_RETURN, MotorDistributionItem::STATUS_RETURNED])
                    ->orderBy('id'),
                'items.unit:id,dealer_id,item_code,tahun_produksi,kode_do,no_surat_jalan,tgl_surat_jalan,no_polisi,kode_negara,nomor_rangka,nomor_mesin,status',
                'items.unit.motor:item_code,type_code,type_description,color_code,color_description,market_name,class',
            ])
            ->where('batch_code', $batchCode)
            ->whereHas('items', fn (Builder $q) => $q->whereIn('status', [
                MotorDistributionItem::STATUS_PENDING_RETURN,
                MotorDistributionItem::STATUS_RETURNED,
            ]))
            ->first();
    }
}
