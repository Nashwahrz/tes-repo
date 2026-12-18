<?php

namespace App\Http\Requests;

use App\Models\Penjualan;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\Rule;

class StorePembayaranRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $merged = [];
        if ($this->filled('metode_pembayaran')) {
            $merged['metode_pembayaran'] = strtoupper(trim((string) $this->input('metode_pembayaran')));
        }
        if ($this->filled('no_faktur')) {
            $merged['no_faktur'] = strtoupper(trim((string) $this->input('no_faktur')));
        }
        if (strtoupper(trim((string) $this->input('metode_pembayaran'))) === Penjualan::METODE_CASH) {
            $merged['bukti_transfer'] = null;
        }
        if (! empty($merged)) {
            $this->merge($merged);
        }
    }

    public function rules(): array
    {
        $buktiRule = $this->hasFile('bukti_transfer')
            ? ['nullable', 'required_if:metode_pembayaran,TRANSFER', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120']
            : ['nullable', 'required_if:metode_pembayaran,TRANSFER', 'string', 'max:500'];

        $rules = [
            'metode_pembayaran' => ['required', 'string', Rule::in([Penjualan::METODE_CASH, Penjualan::METODE_TRANSFER])],
            'jumlah_bayar'      => ['required', 'numeric', 'min:0'],
            'bukti_transfer'    => $buktiRule,
            'catatan'           => ['nullable', 'string', 'max:1000'],
        ];

        if (! $this->route('id')) {
            $rules['no_faktur'] = ['required', 'string', 'max:60'];
        }

        return $rules;
    }

    public function messages(): array
    {
        return [
            'no_faktur.required'         => 'Nomor faktur wajib diisi.',
            'metode_pembayaran.required' => 'Metode pembayaran wajib dipilih (CASH atau TRANSFER).',
            'metode_pembayaran.in'       => 'Metode pembayaran harus CASH atau TRANSFER.',
            'jumlah_bayar.required'      => 'Jumlah bayar wajib diisi.',
            'jumlah_bayar.numeric'       => 'Jumlah bayar harus berupa angka.',
            'jumlah_bayar.min'           => 'Jumlah bayar tidak boleh kurang dari 0.',
            'bukti_transfer.required_if' => 'Bukti transfer wajib diunggah jika metode pembayaran TRANSFER.',
            'bukti_transfer.mimes'       => 'Bukti transfer harus berformat JPG, JPEG, PNG, atau PDF.',
            'bukti_transfer.max'         => 'Ukuran bukti transfer maksimal 5 MB.',
        ];
    }

    protected function failedValidation(Validator $validator): void
    {
        if (! $this->expectsJson()) {
            parent::failedValidation($validator);
        }

        throw new HttpResponseException(response()->json([
            'success' => false,
            'message' => 'Data pembayaran tidak valid.',
            'errors'  => $validator->errors(),
        ], 422));
    }
}
