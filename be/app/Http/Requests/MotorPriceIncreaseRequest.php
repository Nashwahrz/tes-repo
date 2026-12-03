<?php

namespace App\Http\Requests;

use App\Http\Responses\MotorPriceResponse;
use App\Models\Motor;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\Rule;

class MotorPriceIncreaseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('item_code')) {
            $this->merge([
                'item_code' => strtoupper(trim((string) $this->input('item_code'))),
            ]);
        }

        /* --- APPLY ALL YEARS (DIKOMEN SEMENTARA) ---
        if ($this->has('apply_all_years')) {
            $rawApply = strtolower(trim((string) $this->input('apply_all_years')));
            if (in_array($rawApply, ['1', 'true'], true)) {
                $this->merge(['apply_all_years' => true]);
            } elseif (in_array($rawApply, ['0', 'false', ''], true)) {
                $this->merge(['apply_all_years' => false]);
            }
        }
        --- */
    }

    public function rules(): array
    {
        // $applyAllYears = filter_var($this->input('apply_all_years', false), FILTER_VALIDATE_BOOLEAN);

        return [
            'item_code'       => ['required', 'string', 'max:6', Rule::exists(Motor::class, 'item_code')],
            // 'apply_all_years' => ['sometimes', 'boolean'],
            'tahun_produksi'  => [
                // $applyAllYears ? 'nullable' : 'required',
                'required',
                'integer',
                'min:2000',
                'max:2100',
            ],
            'harga_kosong'   => ['required', 'numeric', 'min:0'],
            'bbn_tnkb_hitam' => ['required', 'numeric', 'min:0'],
            'bbn_tnkb_merah' => ['required', 'numeric', 'min:0'],
            'catatan'        => ['nullable', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'item_code.required'      => 'Kode item motor wajib diisi.',
            'item_code.max'           => 'Kode item motor maksimal 6 karakter.',
            'item_code.exists'        => 'Kode item motor tidak ditemukan di master motor.',
            'tahun_produksi.required' => 'Tahun produksi wajib diisi.',
            'tahun_produksi.integer'  => 'Tahun produksi harus berupa angka tahun.',
            'tahun_produksi.min'      => 'Tahun produksi minimal tahun 2000.',
            'tahun_produksi.max'      => 'Tahun produksi maksimal tahun 2100.',
            'harga_kosong.required'   => 'Harga kosong (tanpa BBN) wajib diisi.',
            'harga_kosong.numeric'    => 'Harga kosong harus berupa angka.',
            'harga_kosong.min'        => 'Harga kosong tidak boleh negatif.',
            'bbn_tnkb_hitam.required' => 'Biaya BBN TNKB Hitam wajib diisi.',
            'bbn_tnkb_hitam.numeric'  => 'Biaya BBN TNKB Hitam harus berupa angka.',
            'bbn_tnkb_hitam.min'      => 'Biaya BBN TNKB Hitam tidak boleh negatif.',
            'bbn_tnkb_merah.required' => 'Biaya BBN TNKB Merah wajib diisi.',
            'bbn_tnkb_merah.numeric'  => 'Biaya BBN TNKB Merah harus berupa angka.',
            'bbn_tnkb_merah.min'      => 'Biaya BBN TNKB Merah tidak boleh negatif.',
        ];
    }

    protected function failedValidation(Validator $validator): void
    {
        throw new HttpResponseException(
            app(MotorPriceResponse::class)->validationError($validator->errors()->toArray())
        );
    }
}
