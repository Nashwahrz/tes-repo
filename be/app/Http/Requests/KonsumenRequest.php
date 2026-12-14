<?php

namespace App\Http\Requests;

use App\Enums\JenisKelamin;
use App\Models\Agama;
use App\Models\KabupatenKota;
use App\Models\Kecamatan;
use App\Models\Kelurahan;
use App\Models\Konsumen;
use App\Models\Pekerjaan;
use App\Models\Provinsi;
use App\Models\TempKonsumen;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\Rule;

class KonsumenRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $sameAsKtp = $this->has('stnk_sama_dengan_ktp')
            ? filter_var($this->input('stnk_sama_dengan_ktp'), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE)
            : true;

        $sameAsKtp = $sameAsKtp ?? true;

        $merged = ['stnk_sama_dengan_ktp' => $sameAsKtp];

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
            $basicFallback = [
                'stnk_nik'     => 'nik',
                'stnk_name'    => 'konsumen_name',
                'stnk_address' => 'ktp_address',
                'stnk_rt'      => 'rt',
                'stnk_rw'      => 'rw',
                'stnk_phone'   => 'phone',
            ];

            foreach ($basicFallback as $stnkKey => $ktpKey) {
                if (! $this->filled($stnkKey)) {
                    $merged[$stnkKey] = $this->input($ktpKey);
                }
            }

            $stnkProvinsi = $this->filled('stnk_fk_provinsi')
                ? $this->input('stnk_fk_provinsi')
                : $this->input('fk_provinsi');
            if (! $this->filled('stnk_fk_provinsi')) {
                $merged['stnk_fk_provinsi'] = $stnkProvinsi;
            }

            $sameProvinsi = (string) $stnkProvinsi === (string) $this->input('fk_provinsi');
            $stnkKab = $this->filled('stnk_fk_kabupaten_kota')
                ? $this->input('stnk_fk_kabupaten_kota')
                : ($sameProvinsi ? $this->input('fk_kabupaten_kota') : null);
            if (! $this->filled('stnk_fk_kabupaten_kota') && $sameProvinsi) {
                $merged['stnk_fk_kabupaten_kota'] = $stnkKab;
            }

            $sameKab = (string) $stnkKab === (string) $this->input('fk_kabupaten_kota');
            $stnkKec = $this->filled('stnk_fk_kecamatan')
                ? $this->input('stnk_fk_kecamatan')
                : ($sameKab ? $this->input('fk_kecamatan') : null);
            if (! $this->filled('stnk_fk_kecamatan') && $sameKab) {
                $merged['stnk_fk_kecamatan'] = $stnkKec;
            }

            $sameKec = (string) $stnkKec === (string) $this->input('fk_kecamatan');
            if (! $this->filled('stnk_fk_kelurahan') && $sameKec) {
                $merged['stnk_fk_kelurahan'] = $this->input('fk_kelurahan');
            }
        }

        $this->merge($merged);
    }

    public function rules(): array
    {
        $isUpdate   = $this->isMethod('put') || $this->isMethod('patch');
        $konsumenId = $this->route('id') ?? $this->route('konsumen');

        $nik       = $this->input('nik');
        $nikExists = !$isUpdate && !empty($nik) && Konsumen::where('nik', $nik)->exists();
        $nikRules = ['required', 'string', 'digits:16'];
        if ($isUpdate) {
            $temp = TempKonsumen::find($konsumenId);
            $ignoreKonsumenId = $temp ? $temp->fk_konsumen : $konsumenId;
            if ($ignoreKonsumenId) {
                $nikRules[] = Rule::unique('konsumens', 'nik')->ignore($ignoreKonsumenId);
            }
        }

        if ($this->hasFile('foto_ktp')) {
            $fotoKtpRules = ['nullable', 'image', 'mimes:jpg,jpeg,png', 'max:2048'];
        } elseif ($isUpdate || $nikExists) {
            $fotoKtpRules = ['nullable', 'string'];
        } else {
            $fotoKtpRules = ['required', 'image', 'mimes:jpg,jpeg,png', 'max:2048'];
        }

        return [
            'foto_ktp'  => $fotoKtpRules,
            'nik'       => $nikRules,
            'konsumen_name'      => ['required', 'string', 'max:255'],
            'birth_date' => ['required', 'date'],
            'gender' => ['required', Rule::enum(JenisKelamin::class)],
            'ktp_address'    => ['required', 'string', 'max:255'],
            'domicile_address' => ['required', 'string', 'max:255'],
            'latitude'  => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'rt'        => ['required', 'string', 'max:3'],
            'rw'        => ['required', 'string', 'max:3'],

            'fk_temp_lahir' => ['required', 'string',
                Rule::exists(KabupatenKota::class, 'kabupaten_kota_code')->where('status', true)],

            'fk_provinsi' => ['required', 'string',
                Rule::exists(Provinsi::class, 'provinsi_code')->where('status', true)],

            'fk_kabupaten_kota' => ['required', 'string',
                Rule::exists(KabupatenKota::class, 'kabupaten_kota_code')
                    ->where('fk_provinsi', $this->input('fk_provinsi'))
                    ->where('status', true)],

            'fk_kecamatan' => ['required', 'string',
                Rule::exists(Kecamatan::class, 'kecamatan_code')
                    ->where('fk_kabupaten_kota', $this->input('fk_kabupaten_kota'))
                    ->where('status', true)],

            'fk_kelurahan' => ['required', 'string',
                Rule::exists(Kelurahan::class, 'kelurahan_code')
                    ->where('fk_kecamatan', $this->input('fk_kecamatan'))
                    ->where('status', true)],

            'fk_agama'     => ['required', 'string', Rule::exists(Agama::class, 'agama_code')->where('status', true)],
            'fk_pekerjaan' => ['required', 'string', Rule::exists(Pekerjaan::class, 'pekerjaan_code')->where('status', true)],

            'marital_status' => ['required', 'string', 'max:50'],
            'nationality'   => ['required', 'string', 'max:50'],
            'phone'           => ['required', 'string', 'max:20'],
            'email'             => ['required', 'email', 'max:255'],

            'stnk_sama_dengan_ktp'   => ['nullable', 'boolean'],
            'stnk_nik'               => ['nullable', 'required_if:stnk_sama_dengan_ktp,false', 'string', 'digits:16'],
            'stnk_name'              => ['nullable', 'required_if:stnk_sama_dengan_ktp,false', 'string', 'max:255'],
            'stnk_address'           => ['nullable', 'required_if:stnk_sama_dengan_ktp,false', 'string', 'max:255'],
            'stnk_rt'                => ['nullable', 'string', 'max:3'],
            'stnk_rw'                => ['nullable', 'string', 'max:3'],
            'stnk_fk_provinsi'       => ['nullable', 'string',
                Rule::exists(Provinsi::class, 'provinsi_code')->where('status', true)],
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
        ];
    }

    public function attributes(): array
    {
        return [
            'foto_ktp'            => 'foto KTP',
            'nik'                 => 'NIK',
            'konsumen_name'      => 'nama',
            'birth_date'           => 'tanggal lahir',
            'gender'       => 'jenis kelamin',
            'rt'                  => 'RT',
            'rw'                  => 'RW',
            'ktp_address'          => 'alamat pada KTP',
            'domicile_address'     => 'alamat domisili',
            'fk_kelurahan'      => 'kelurahan',
            'fk_kecamatan'      => 'kecamatan',
            'fk_kabupaten_kota' => 'kabupaten/kota',
            'fk_provinsi'       => 'provinsi',
            'fk_agama'          => 'agama',
            'fk_pekerjaan'      => 'pekerjaan',
            'marital_status'         => 'status perkawinan',
            'phone'                  => 'nomor telepon',
            'stnk_sama_dengan_ktp'   => 'kesamaan data STNK dengan KTP',
            'stnk_nik'               => 'NIK STNK',
            'stnk_name'              => 'nama pada STNK',
            'stnk_address'           => 'alamat pada STNK',
            'stnk_rt'                => 'RT STNK',
            'stnk_rw'                => 'RW STNK',
            'stnk_fk_kelurahan'      => 'kelurahan STNK',
            'stnk_fk_kecamatan'      => 'kecamatan STNK',
            'stnk_fk_kabupaten_kota' => 'kabupaten/kota STNK',
            'stnk_fk_provinsi'       => 'provinsi STNK',
            'stnk_phone'             => 'nomor telepon STNK',
            'stnk_relation'          => 'hubungan pemilik STNK',
        ];
    }

    public function messages(): array
    {
        return [

            'required'    => ':attribute wajib diisi.',
            'required_if' => ':attribute wajib diisi jika data STNK berbeda dengan KTP.',
            'string'   => ':attribute harus berupa teks.',
            'date'     => 'Format :attribute tidak valid.',
            'numeric'  => ':attribute harus berupa angka.',
            'email'    => 'Format :attribute tidak valid.',
            'max'      => [
                'string'  => ':attribute maksimal :max karakter.',
                'file'    => 'Ukuran :attribute maksimal :max KB.',
            ],
            'between'  => [
                'numeric' => ':attribute harus di antara :min dan :max.',
            ],

            'foto_ktp.image'    => 'Foto KTP harus berupa gambar.',
            'foto_ktp.mimes'    => 'Format foto KTP harus JPG, JPEG, atau PNG.',
            'foto_ktp.max'      => 'Ukuran foto KTP maksimal 512 kb.',
            'foto_ktp.uploaded' => 'Foto KTP gagal diunggah, coba lagi.',

            'nik.digits' => 'NIK harus terdiri dari 16 digit angka.',
            'nik.unique' => 'NIK sudah terdaftar.',

            'gender.enum' => 'Jenis kelamin tidak valid.',

            'rt.max' => 'RT maksimal 3 karakter.',
            'rw.max' => 'RW maksimal 3 karakter.',
            'phone.max' => 'Nomor telepon maksimal 20 karakter.',

     
            'fk_tmp_lahir.exists'      => 'Tempat lahir tidak valid.',
            'fk_provinsi.exists'       => 'Provinsi tidak valid.',
            'fk_kabupaten_kota.exists' => 'Kabupaten/kota tidak valid atau tidak sesuai dengan provinsi yang dipilih.',
            'fk_kecamatan.exists'      => 'Kecamatan tidak valid atau tidak sesuai dengan kabupaten/kota yang dipilih.',
            'fk_kelurahan.exists'      => 'Kelurahan tidak valid atau tidak sesuai dengan kecamatan yang dipilih.',
            'fk_agama.exists'          => 'Agama tidak valid.',
            'fk_pekerjaan.exists'           => 'Pekerjaan tidak valid.',
            'stnk_nik.digits'               => 'NIK STNK harus terdiri dari 16 digit angka.',
            'stnk_fk_provinsi.exists'       => 'Provinsi STNK tidak valid.',
            'stnk_fk_kabupaten_kota.exists' => 'Kabupaten/kota STNK tidak valid atau tidak sesuai dengan provinsi STNK yang dipilih.',
            'stnk_fk_kecamatan.exists'      => 'Kecamatan STNK tidak valid atau tidak sesuai dengan kabupaten/kota STNK yang dipilih.',
            'stnk_fk_kelurahan.exists'      => 'Kelurahan STNK tidak valid atau tidak sesuai dengan kecamatan STNK yang dipilih.',
        ];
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