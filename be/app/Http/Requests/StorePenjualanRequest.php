<?php

namespace App\Http\Requests;

use App\Enums\StatusKonsumen;
use App\Models\KabupatenKota;
use App\Models\Kecamatan;
use App\Models\Kelurahan;
use App\Models\Konsumen;
use App\Models\Provinsi;
use App\Models\TempKonsumen;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\Rule;

class StorePenjualanRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $sameAsKtp = $this->has('stnk_sama_dengan_ktp')
            ? filter_var($this->input('stnk_sama_dengan_ktp'), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE)
            : true;

        $sameAsKtp = $sameAsKtp ?? true;

        $merged = [
            'stnk_sama_dengan_ktp' => $sameAsKtp,
            'jenis_bbn'            => strtoupper(trim((string) $this->input('jenis_bbn', 'HITAM'))),
        ];

        if ($sameAsKtp) {
            $merged += [
                'stnk_nik'               => null,
                'stnk_name'              => null,
                'stnk_address'           => null,
                'stnk_rt'                => null,
                'stnk_rw'                => null,
                'stnk_fk_kelurahan'      => null,
                'stnk_fk_kecamatan'      => null,
                'stnk_fk_kabupaten_kota' => null,
                'stnk_fk_provinsi'       => null,
                'stnk_phone'             => null,
                'stnk_relation'          => null,
            ];
        } else {
            $konsumen = $this->filled('fk_konsumen')
                ? Konsumen::find((int) $this->input('fk_konsumen'))
                : null;

            if ($konsumen) {
                $basicFallback = [
                    'stnk_nik'     => $konsumen->nik,
                    'stnk_name'    => $konsumen->konsumen_name,
                    'stnk_address' => $konsumen->ktp_address,
                    'stnk_rt'      => $konsumen->rt,
                    'stnk_rw'      => $konsumen->rw,
                    'stnk_phone'   => $konsumen->phone,
                ];

                foreach ($basicFallback as $stnkKey => $ktpVal) {
                    if (! $this->filled($stnkKey)) {
                        $merged[$stnkKey] = $ktpVal;
                    }
                }

                $stnkProvinsi = $this->filled('stnk_fk_provinsi')
                    ? $this->input('stnk_fk_provinsi')
                    : $konsumen->fk_provinsi;
                if (! $this->filled('stnk_fk_provinsi')) {
                    $merged['stnk_fk_provinsi'] = $stnkProvinsi;
                }

                $sameProvinsi = (string) $stnkProvinsi === (string) $konsumen->fk_provinsi;
                $stnkKab = $this->filled('stnk_fk_kabupaten_kota')
                    ? $this->input('stnk_fk_kabupaten_kota')
                    : ($sameProvinsi ? $konsumen->fk_kabupaten_kota : null);
                if (! $this->filled('stnk_fk_kabupaten_kota') && $sameProvinsi) {
                    $merged['stnk_fk_kabupaten_kota'] = $stnkKab;
                }

                $sameKab = (string) $stnkKab === (string) $konsumen->fk_kabupaten_kota;
                $stnkKec = $this->filled('stnk_fk_kecamatan')
                    ? $this->input('stnk_fk_kecamatan')
                    : ($sameKab ? $konsumen->fk_kecamatan : null);
                if (! $this->filled('stnk_fk_kecamatan') && $sameKab) {
                    $merged['stnk_fk_kecamatan'] = $stnkKec;
                }

                $sameKec = (string) $stnkKec === (string) $konsumen->fk_kecamatan;
                if (! $this->filled('stnk_fk_kelurahan') && $sameKec) {
                    $merged['stnk_fk_kelurahan'] = $konsumen->fk_kelurahan;
                }
            }
        }

        $this->merge($merged);
    }

    public function rules(): array
    {
        return [
            'fk_konsumen'            => ['required', 'integer', 'exists:konsumens,id'],
            'fk_motor_unit'          => ['required', 'integer', 'exists:motor_units,id'],
            'jenis_bbn'              => ['required', 'string', Rule::in(['HITAM', 'MERAH'])],
            'diskon'                 => ['nullable', 'numeric', 'min:0'],
            'catatan'                => ['nullable', 'string', 'max:1000'],

            'stnk_sama_dengan_ktp'   => ['nullable', 'boolean'],
            'stnk_nik'               => ['nullable', 'required_if:stnk_sama_dengan_ktp,false', 'string', 'digits:16'],
            'stnk_name'              => ['nullable', 'required_if:stnk_sama_dengan_ktp,false', 'string', 'max:255'],
            'stnk_address'           => ['nullable', 'required_if:stnk_sama_dengan_ktp,false', 'string', 'max:255'],
            'stnk_rt'                => ['nullable', 'string', 'max:3'],
            'stnk_rw'                => ['nullable', 'string', 'max:3'],
            'stnk_fk_provinsi'       => ['nullable', 'string', Rule::exists(Provinsi::class, 'provinsi_code')->where('status', true)],
            'stnk_fk_kabupaten_kota' => ['nullable', 'string',
                Rule::exists(KabupatenKota::class, 'kabupaten_kota_code')
                    ->when($this->filled('stnk_fk_provinsi'), fn ($q) => $q->where('fk_provinsi', $this->input('stnk_fk_provinsi')))
                    ->where('status', true)],
            'stnk_fk_kecamatan'      => ['nullable', 'string',
                Rule::exists(Kecamatan::class, 'kecamatan_code')
                    ->when($this->filled('stnk_fk_kabupaten_kota'), fn ($q) => $q->where('fk_kabupaten_kota', $this->input('stnk_fk_kabupaten_kota')))
                    ->where('status', true)],
            'stnk_fk_kelurahan'      => ['nullable', 'string',
                Rule::exists(Kelurahan::class, 'kelurahan_code')
                    ->when($this->filled('stnk_fk_kecamatan'), fn ($q) => $q->where('fk_kecamatan', $this->input('stnk_fk_kecamatan')))
                    ->where('status', true)],
            'stnk_phone'             => ['nullable', 'string', 'max:20'],
            'stnk_relation'          => ['nullable', 'string', 'max:50'],

            'pembeli_nik'               => ['nullable', 'string', 'digits:16'],
            'pembeli_konsumen_name'     => ['nullable', 'string', 'max:255'],
            'pembeli_ktp_address'       => ['nullable', 'string', 'max:255'],
            'pembeli_domicile_address'  => ['nullable', 'string', 'max:255'],
            'pembeli_rt'                => ['nullable', 'string', 'max:3'],
            'pembeli_rw'                => ['nullable', 'string', 'max:3'],
            'pembeli_fk_provinsi'       => ['nullable', 'string', Rule::exists(Provinsi::class, 'provinsi_code')->where('status', true)],
            'pembeli_fk_kabupaten_kota' => ['nullable', 'string',
                Rule::exists(KabupatenKota::class, 'kabupaten_kota_code')
                    ->when($this->filled('pembeli_fk_provinsi'), fn ($q) => $q->where('fk_provinsi', $this->input('pembeli_fk_provinsi')))
                    ->where('status', true)],
            'pembeli_fk_kecamatan'      => ['nullable', 'string',
                Rule::exists(Kecamatan::class, 'kecamatan_code')
                    ->when($this->filled('pembeli_fk_kabupaten_kota'), fn ($q) => $q->where('fk_kabupaten_kota', $this->input('pembeli_fk_kabupaten_kota')))
                    ->where('status', true)],
            'pembeli_fk_kelurahan'      => ['nullable', 'string',
                Rule::exists(Kelurahan::class, 'kelurahan_code')
                    ->when($this->filled('pembeli_fk_kecamatan'), fn ($q) => $q->where('fk_kecamatan', $this->input('pembeli_fk_kecamatan')))
                    ->where('status', true)],
            'pembeli_phone'             => ['nullable', 'string', 'max:20'],
            'pembeli_email'             => ['nullable', 'email', 'max:255'],
        ];
    }

    public function messages(): array
    {
        return [
            'fk_konsumen.required'          => 'Konsumen wajib dipilih.',
            'fk_konsumen.exists'            => 'Data konsumen tidak ditemukan atau belum disetujui.',
            'fk_motor_unit.required'        => 'Unit motor wajib dipilih.',
            'fk_motor_unit.exists'          => 'Unit motor tidak ditemukan.',
            'jenis_bbn.in'                  => 'Jenis BBN harus HITAM atau MERAH.',
            'required_if'                   => ':attribute wajib diisi.',
            'stnk_nik.digits'               => 'NIK STNK harus terdiri dari 16 digit angka.',
            'stnk_fk_provinsi.exists'       => 'Provinsi STNK tidak valid.',
            'stnk_fk_kabupaten_kota.exists' => 'Kabupaten/kota STNK tidak valid atau tidak sesuai provinsi STNK.',
            'stnk_fk_kecamatan.exists'      => 'Kecamatan STNK tidak valid atau tidak sesuai kabupaten/kota STNK.',
            'stnk_fk_kelurahan.exists'      => 'Kelurahan STNK tidak valid atau tidak sesuai kecamatan STNK.',
            'pembeli_nik.digits'            => 'NIK pembeli harus terdiri dari 16 digit angka.',
            'pembeli_email.email'           => 'Format email pembeli tidak valid.',
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($validator->errors()->has('fk_konsumen') && $this->filled('fk_konsumen')) {
                $pendingTemp = TempKonsumen::find((int) $this->input('fk_konsumen'));
                if ($pendingTemp && $pendingTemp->status !== StatusKonsumen::Diterima) {
                    $statusLabel = $pendingTemp->status?->value ?? (string) $pendingTemp->status;
                    $validator->errors()->forget('fk_konsumen');
                    $validator->errors()->add(
                        'fk_konsumen',
                        "Data konsumen belum di-ACC (status: {$statusLabel}), sehingga belum dapat digunakan untuk penjualan."
                    );
                }
            }
        });
    }

    protected function failedValidation(Validator $validator): void
    {
        if (! $this->expectsJson()) {
            parent::failedValidation($validator);
        }

        throw new HttpResponseException(response()->json([
            'success' => false,
            'message' => 'Data yang dikirim tidak valid.',
            'errors'  => $validator->errors(),
        ], 422));
    }
}
